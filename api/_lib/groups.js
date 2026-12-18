import { randomBytes } from 'node:crypto';
import { profileComplete } from '../../src/lib/roles.js';
import { canParticipate } from '../../src/lib/groups.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export function newInviteCode(len = 10) {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export const participantCount = async (sql, groupId) => {
  const [{ n }] = await sql`select count(*)::int as n from members where group_id = ${groupId} and status = 'joined' and is_participant`;
  return n;
};

// Adds `user` to `group` as a joined participant. Call inside a transaction that holds the group row lock.
// Returns { ok: true } or { error } using codes the UI understands.
export async function joinAsParticipant(tx, group, user) {
  if (!canParticipate(user.role)) return { error: 'role_cannot_participate' };
  if (!profileComplete(user)) return { error: 'profile_incomplete' };
  const late = group.status === 'running' && group.late_join;
  if (group.status !== 'open' && !late) return { error: 'group_closed' };
  const [existing] = await tx`select id, status from members where group_id = ${group.id} and lower(email) = lower(${user.email})`;
  if (existing?.status === 'removed') return { error: 'removed' };
  if (existing?.status === 'joined') {
    await tx`update members set is_participant = true, user_id = ${user.id} where id = ${existing.id}`;
    return { ok: true, already: true };
  }
  if ((await participantCount(tx, group.id)) >= group.max_size) return { error: 'group_full' };
  if (existing) {
    await tx`update members set user_id = ${user.id}, status = 'joined', is_participant = true, joined_at = now() where id = ${existing.id}`;
  } else {
    await tx`insert into members (group_id, user_id, email, status, is_participant, joined_at) values (${group.id}, ${user.id}, ${user.email}, 'joined', true, now())`;
  }
  // Run it again: bring last round's wishlist along so people only have to tweak it.
  if (group.previous_group_id) {
    await tx`insert into wishlist_items (group_id, user_id, title, url, price, note, position)
      select ${group.id}, user_id, title, url, price, note, position from wishlist_items w
      where w.group_id = ${group.previous_group_id} and w.user_id = ${user.id} and w.price <= ${group.budget}
        and not exists (select 1 from wishlist_items x where x.group_id = ${group.id} and x.user_id = ${user.id})`;
  }
  if (late) return { ok: true, late: true };
  return { ok: true };
}

export const ERROR_STATUS = { role_cannot_participate: 403, profile_incomplete: 400, group_closed: 409, removed: 403, group_full: 409, too_late: 409 };

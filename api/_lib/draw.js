import { randomInt } from 'node:crypto';
import { makeAssignments } from '../../src/lib/draw.js';
import { isComplete } from '../../src/lib/wishlist.js';

// Readiness of a group's participants (joined, taking part): who still lacks a complete wishlist.
export async function readiness(sql, groupId) {
  return sql`select u.id as "userId", u.name, (select count(*)::int from wishlist_items w where w.group_id = m.group_id and w.user_id = m.user_id) as items
    from members m join users u on u.id = m.user_id where m.group_id = ${groupId} and m.status = 'joined' and m.is_participant order by m.joined_at`;
}

// Draws names for a group. Run inside a transaction. Returns { ok } or { error, ... }.
export async function drawGroup(tx, groupId) {
  const [g] = await tx`select id, status, min_size from groups where id = ${groupId} for update`;
  if (!g) return { error: 'not_found' };
  if (g.status !== 'open') return { error: 'group_closed' };
  const people = await readiness(tx, groupId);
  if (people.length < g.min_size) return { error: 'not_enough_members', needed: g.min_size };
  const lacking = people.filter((p) => !isComplete(p.items));
  if (lacking.length) return { error: 'wishlists_incomplete', names: lacking.map((p) => p.name) };
  const pairs = makeAssignments(people.map((p) => p.userId), () => randomInt(0, 2 ** 31) / 2 ** 31);
  for (const [giver, receiver] of pairs) {
    await tx`insert into assignments (group_id, giver_id, receiver_id) values (${groupId}, ${giver}, ${receiver})`;
  }
  await tx`update groups set status = 'drawn', drawn_at = now() where id = ${groupId}`;
  return { ok: true };
}

import { T, k } from '../store/keys.js';
import { getMembers, getMeta } from './groups.js';
import { emailFor } from '../mail.js';
import { parseEmails, MAX_INVITES_PER_REQUEST } from '../../../src/lib/groups.js';

// Organizer invites people by email: a pending member row per address, plus an email with the join link.
export async function inviteByEmail(store, mailer, actor, groupId, rawEmails, { appUrl = process.env.SITE_ORIGIN || '' } = {}) {
  const meta = await getMeta(store, groupId);
  if (!meta || meta.organizerId !== actor.userId || meta.kind !== 'private') return { error: 'not_found' };
  if (meta.status !== 'open') return { error: 'group_closed' };
  const { valid, invalid } = parseEmails(rawEmails);
  if (!valid.length) return { error: 'no_valid_emails', invalid };
  if (valid.length > MAX_INVITES_PER_REQUEST) return { error: 'too_many_emails', max: MAX_INVITES_PER_REQUEST };
  const members = await getMembers(store, groupId);
  const have = new Set(members.filter((m) => m.status !== 'removed').map((m) => String(m.email).toLowerCase()));
  const fresh = valid.filter((e) => !have.has(e));
  if (members.filter((m) => m.status !== 'removed').length + fresh.length > meta.maxSize) return { error: 'group_full' };
  const link = `${String(appUrl).replace(/\/$/, '')}/join/${meta.inviteCode}`;
  const failed = [];
  for (const email of fresh) {
    await store.put(T.SANTA, { ...k.invite(groupId, email), entity: 'member', groupId, userId: null, email, name: null, status: 'invited', isOrganizer: false, isParticipant: true });
    try {
      await mailer.sendMail({ to: email, ...emailFor(`${actor.name} invited you to a Secret Santa`,
        `${actor.name} invited you to join “${meta.name}”, a Secret Santa with a budget of up to ₹${meta.budget}. If you weren't expecting this, you can ignore the email.`, link, 'Join the group') });
    } catch (err) { console.error('invite mail failed', err.message); failed.push(email); }
  }
  return { added: fresh.length, alreadyInvited: valid.length - fresh.length, invalid, emailFailed: failed };
}

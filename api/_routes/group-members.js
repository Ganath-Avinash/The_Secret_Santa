import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { repairDropout } from '../_lib/repair.js';
import { sendMail } from '../_lib/mail.js';
import { parseEmails, MAX_INVITES_PER_REQUEST } from '../../src/lib/groups.js';
import { isUuid } from '../_lib/ids.js';

// Invitations go out from our own mail domain, so one organizer may only add this many people a day (creating and cancelling groups cannot get around it).
const DAILY_INVITE_LIMIT = 150;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function inviteEmail({ inviter, group, link }) {
  const text = `${inviter} invited you to join "${group.name}" on The Secret Santa (budget up to ₹${group.budget}).\n\nJoin here: ${link}\n\nIf you weren't expecting this, you can ignore the email.`;
  const html = `<div style="font-family:Georgia,serif;background:#faf7f0;padding:32px"><div style="max-width:460px;margin:auto;background:#fffdf8;border:1px solid #e4dcc9;border-radius:18px;padding:32px;color:#2b2f24">
<h1 style="font-size:22px;margin:0 0 12px">You're invited</h1>
<p style="font-family:Arial,sans-serif;margin:0 0 20px"><strong>${esc(inviter)}</strong> invited you to join <strong>${esc(group.name)}</strong>, a Secret Santa with a budget of up to ₹${group.budget}.</p>
<p style="margin:0 0 20px"><a href="${esc(link)}" style="font-family:Arial,sans-serif;display:inline-block;background:#4a5239;color:#fffdf8;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">Join the group</a></p>
<p style="font-family:Arial,sans-serif;font-size:13px;color:#5b6150;margin:0">If you weren't expecting this, you can ignore the email.</p></div></div>`;
  return { subject: `${inviter} invited you to a Secret Santa`, text, html };
}

export default handler(async (req, res) => {
  if (!allow(req, res, ['POST', 'DELETE'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const sql = db();

  if (req.method === 'POST') {
    const groupId = req.body?.groupId;
    if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
    const [group] = await sql`select id, name, budget, status, invite_code, max_size from groups where id = ${groupId} and organizer_id = ${user.id} and kind = 'private'`;
    if (!group) return json(res, 404, { error: 'not_found' });
    if (group.status !== 'open') return json(res, 409, { error: 'group_closed' });

    const { valid, invalid } = parseEmails(req.body?.emails);
    if (!valid.length) return json(res, 400, { error: 'no_valid_emails', invalid });
    if (valid.length > MAX_INVITES_PER_REQUEST) return json(res, 400, { error: 'too_many_emails', max: MAX_INVITES_PER_REQUEST });

    const [{ n }] = await sql`select count(*)::int as n from members where group_id = ${group.id} and status <> 'removed'`;
    const existing = new Set((await sql`select lower(email) as e from members where group_id = ${group.id}`).map((r) => r.e));
    const fresh = valid.filter((e) => !existing.has(e));
    if (n + fresh.length > group.max_size) return json(res, 409, { error: 'group_full' });

    const [{ sent }] = await sql`select count(*)::int as sent from members m join groups g on g.id = m.group_id
      where g.organizer_id = ${user.id} and not m.is_organizer and m.invited_at > now() - interval '24 hours'`;
    if (sent + fresh.length > DAILY_INVITE_LIMIT) return json(res, 429, { error: 'too_many_invites' });

    const users = fresh.length ? await sql`select id, lower(email) as e from users where lower(email) in ${sql(fresh)}` : [];
    const byEmail = new Map(users.map((u) => [u.e, u.id]));
    // `on conflict do nothing`: two requests inviting the same address at once must not crash, and only the one that inserted sends the email.
    const added = [];
    for (const e of fresh) {
      const r = await sql`insert into members (group_id, user_id, email, status, is_participant) values (${group.id}, ${byEmail.get(e) ?? null}, ${e}, 'invited', true)
        on conflict (group_id, lower(email)) do nothing returning id`;
      if (r.length) added.push(e);
    }

    const origin = (process.env.APP_URL || '').replace(/\/$/, '');
    const link = `${origin}/join/${group.invite_code}`;
    const failed = [];
    for (const e of added) {
      try { await sendMail({ to: e, ...inviteEmail({ inviter: user.name, group, link }) }); }
      catch (err) { console.error('invite mail failed', err.message); failed.push(e); }
    }
    return json(res, 200, { added: added.length, alreadyInvited: valid.length - added.length, invalid, emailFailed: failed });
  }

  // DELETE ?groupId=&memberId= : the organizer removes someone, or a member leaves (own row).
  const { groupId, memberId } = req.query || {};
  if (!isUuid(groupId) || !isUuid(memberId)) return json(res, 400, { error: 'invalid_id' });
  const [group] = await sql`select id, organizer_id, status from groups where id = ${groupId}`;
  const [member] = group ? await sql`select id, user_id, is_organizer from members where id = ${memberId} and group_id = ${groupId} and status <> 'removed'` : [];
  if (!group || !member) return json(res, 404, { error: 'not_found' });
  const isOrganizer = group.organizer_id === user.id;
  const isSelf = member.user_id === user.id;
  if (!isOrganizer && !isSelf) return json(res, 404, { error: 'not_found' });
  if (member.is_organizer) return json(res, 400, { error: 'cannot_remove_organizer' });
  if (group.status === 'running') {
    if (!member.user_id) return json(res, 404, { error: 'not_found' });
    const out = await repairDropout(sql, { groupId, userId: member.user_id });
    if (out.error) return json(res, out.error === 'not_found' ? 404 : 409, { error: out.error });
    return json(res, 200, { ok: true });
  }
  if (group.status !== 'open') return json(res, 409, { error: 'group_closed' });
  await sql`update members set status = 'removed' where id = ${memberId}`;
  json(res, 200, { ok: true });
});

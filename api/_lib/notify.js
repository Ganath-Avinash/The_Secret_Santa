import { sendMail } from './mail.js';
import { dareFor } from '../../src/lib/tasks.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function emailFor(title, body, link) {
  const text = `${title}\n\n${body}\n\n${link}`;
  const html = `<div style="font-family:Georgia,serif;background:#faf7f0;padding:32px"><div style="max-width:460px;margin:auto;background:#fffdf8;border:1px solid #e4dcc9;border-radius:18px;padding:32px;color:#2b2f24">
<h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1>
<p style="font-family:Arial,sans-serif;margin:0 0 20px">${esc(body)}</p>
<p style="margin:0"><a href="${esc(link)}" style="font-family:Arial,sans-serif;display:inline-block;background:#4a5239;color:#fffdf8;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">Open The Secret Santa</a></p></div></div>`;
  return { subject: title, text, html };
}

// Adds an in-app notification, and optionally emails the same message (best effort: never throws).
// `link` overrides where the email button goes (an invitation points at the join page, which a not-yet-member can open).
export async function notify(sql, { userId, groupId = null, kind, title, body, email = false, link = null }) {
  await sql`insert into notifications (user_id, group_id, kind, title, body) values (${userId}, ${groupId}, ${kind}, ${title}, ${body})`;
  if (!email) return;
  try {
    const [u] = await sql`select email from users where id = ${userId}`;
    const origin = (process.env.APP_URL || '').replace(/\/$/, '');
    await sendMail({ to: u.email, ...emailFor(title, body, link || (groupId ? `${origin}/group/${groupId}` : origin)) });
  } catch (err) { console.error('notification email failed', err.message); }
}

// Same message to many people in one go: one insert, one email lookup, mails sent in parallel. (Sending one by one took
// three round trips per person, which for a full group ran past the request time limit.)
export async function notifyMany(sql, { userIds, groupId = null, kind, title, body, email = false, link = null }) {
  if (!userIds.length) return;
  await sql`insert into notifications ${sql(userIds.map((u) => ({ user_id: u, group_id: groupId, kind, title, body })))}`;
  if (!email) return;
  const origin = (process.env.APP_URL || '').replace(/\/$/, '');
  const rows = await sql`select email from users where id in ${sql(userIds)}`;
  const mail = emailFor(title, body, link || (groupId ? `${origin}/group/${groupId}` : origin));
  await Promise.allSettled(rows.map((r) => sendMail({ to: r.email, ...mail }).catch((err) => console.error('notification email failed', err.message))));
}

// Tells everyone in a group that names were drawn.
export async function notifyDrawn(sql, groupId) {
  const [g] = await sql`select name, budget from groups where id = ${groupId}`;
  const people = await sql`select giver_id as user_id from assignments where group_id = ${groupId}`;
  await notifyMany(sql, { userIds: people.map((p) => p.user_id), groupId, kind: 'drawn', email: true,
    title: `Names are drawn in ${g.name}`,
    body: `Open the group to see who you're gifting. Buy by day 5 and deliver by day 7, budget up to ₹${g.budget}.` });
}

// Day-4 nudge for everyone who has not marked a purchase yet (sent once per person per group).
export async function sendBuyReminders(sql) {
  const rows = await sql`
    select a.group_id, a.giver_id, g.name, g.budget from assignments a join groups g on g.id = a.group_id
    where g.status = 'running' and g.starts_at + interval '4 days' <= now() and g.starts_at + interval '5 days' > now()
      and not exists (select 1 from purchases p where p.group_id = a.group_id and p.giver_id = a.giver_id)
      and not exists (select 1 from notifications n where n.group_id = a.group_id and n.user_id = a.giver_id and n.kind = 'remind_buy')`;
  for (const r of rows) {
    await notify(sql, { userId: r.giver_id, groupId: r.group_id, kind: 'remind_buy', email: true,
      title: `One day left to buy in ${r.name}`, body: `Purchases are due by the end of day 5. Keep to the group budget (${r.budget ? '₹' + r.budget : 'see the group page'}) and mark your gift as bought with a photo of the receipt.` });
  }
  return rows.length;
}

// Gentle nudge, at most once every 2 days per person per group, to people who have joined a still-open group but have not finished a wishlist (3+ items).
export async function sendWishlistReminders(sql) {
  const rows = await sql`
    select m.user_id, g.id as group_id, g.name from members m join groups g on g.id = m.group_id
    where g.status = 'open' and g.kind = 'private' and m.status = 'joined' and m.is_participant and m.user_id is not null and m.joined_at < now() - interval '1 day'
      and (select count(*) from wishlist_items w where w.group_id = g.id and w.user_id = m.user_id) < 3
      and not exists (select 1 from notifications n where n.group_id = g.id and n.user_id = m.user_id and n.kind = 'remind_wishlist' and n.created_at > now() - interval '2 days')`;
  for (const r of rows) {
    await notify(sql, { userId: r.user_id, groupId: r.group_id, kind: 'remind_wishlist', email: true,
      link: `${(process.env.APP_URL || '').replace(/\/$/, '')}/wishlist?group=${r.group_id}`,
      title: `Add your wishlist for ${r.name}`, body: 'The draw cannot happen until everyone has 3 to 10 wishlist items. It only takes a minute.' });
  }
  return rows.length;
}

// Marks overdue tasks as missed: the receiver simply gets no clue, and the Santa gets a playful dare in the chat.
export async function markMissedTasks(sql) {
  const rows = await sql`update tasks set status = 'missed' where status = 'sent' and due_at < now() returning id, group_id, giver_id, title`;
  for (const [i, t] of rows.entries()) {
    const dare = dareFor(Math.floor(Date.now() / 1000) + i);
    await sql`insert into messages (group_id, giver_id, sender, visible_to, body) values (${t.group_id}, ${t.giver_id}, 'system', 'santa', ${`Your receiver missed “${t.title}”. ${dare}`.slice(0, 500)})`;
    await notify(sql, { userId: t.giver_id, groupId: t.group_id, kind: 'task_missed', title: 'A task went unanswered', body: 'No clue was unlocked. A dare is waiting in your chat.' });
  }
  return rows.length;
}

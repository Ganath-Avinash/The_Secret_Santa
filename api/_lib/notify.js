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
export async function notify(sql, { userId, groupId = null, kind, title, body, email = false }) {
  await sql`insert into notifications (user_id, group_id, kind, title, body) values (${userId}, ${groupId}, ${kind}, ${title}, ${body})`;
  if (!email) return;
  try {
    const [u] = await sql`select email from users where id = ${userId}`;
    const origin = (process.env.APP_URL || '').replace(/\/$/, '');
    await sendMail({ to: u.email, ...emailFor(title, body, groupId ? `${origin}/group/${groupId}` : origin) });
  } catch (err) { console.error('notification email failed', err.message); }
}

// Tells everyone in a group that names were drawn.
export async function notifyDrawn(sql, groupId) {
  const [g] = await sql`select name, budget from groups where id = ${groupId}`;
  const people = await sql`select giver_id as user_id from assignments where group_id = ${groupId}`;
  for (const p of people) {
    await notify(sql, { userId: p.user_id, groupId, kind: 'drawn', email: true,
      title: `Names are drawn in ${g.name}`,
      body: `Open the group to see who you're gifting. Buy by day 5 and deliver by day 7, budget up to ₹${g.budget}.` });
  }
}

// Day-4 nudge for everyone who has not marked a purchase yet (sent once per person per group).
export async function sendBuyReminders(sql) {
  const rows = await sql`
    select a.group_id, a.giver_id, g.name from assignments a join groups g on g.id = a.group_id
    where g.status = 'running' and g.starts_at + interval '4 days' <= now() and g.starts_at + interval '5 days' > now()
      and not exists (select 1 from purchases p where p.group_id = a.group_id and p.giver_id = a.giver_id)
      and not exists (select 1 from notifications n where n.group_id = a.group_id and n.user_id = a.giver_id and n.kind = 'remind_buy')`;
  for (const r of rows) {
    await notify(sql, { userId: r.giver_id, groupId: r.group_id, kind: 'remind_buy', email: true,
      title: `One day left to buy in ${r.name}`, body: 'Purchases are due by the end of day 5. Mark your gift as bought with a photo of the receipt.' });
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

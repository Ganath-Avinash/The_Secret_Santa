import { createHash, randomBytes } from 'node:crypto';
import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { markMissedTasks, notify } from '../_lib/notify.js';
import { findThread, validSide } from '../_lib/thread.js';
import { MAX_TASKS, TASK_HOURS, clueFor, taskTitle } from '../../src/lib/tasks.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));
const hash = (t) => createHash('sha256').update(t).digest('hex');
const PUBLIC = `title, status, due_at as "dueAt", completed_at as "completedAt"`;

// GET ?groupId&side        list tasks of your thread (Santa: with answers; receiver: with clues and one-time links)
// GET ?token=              the task a one-time link points to (receiver only)
// POST {groupId, kind}     Santa sends a task
// PUT  {token, answer}     receiver completes a task, which unlocks the next clue
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST', 'PUT'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const sql = db();
  await markMissedTasks(sql).catch((e) => console.error('missed-task sweep failed', e.message)); // lazily, so deadlines are exact

  const token = req.method === 'GET' ? req.query?.token : req.body?.token;
  if (token !== undefined && req.method !== 'POST') {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(token))) return json(res, 404, { error: 'not_found' });
    const [t] = await sql`select id, group_id, giver_id, title, status, due_at, answer from tasks where token_hash = ${hash(token)} and receiver_id = ${user.id}`;
    if (!t) return json(res, 404, { error: 'not_found' });
    if (req.method === 'PUT') {
      const answer = String(req.body?.answer ?? '').trim();
      if (!answer || answer.length > 200) return json(res, 400, { error: 'invalid_answer' });
      if (t.status !== 'sent') return json(res, 409, { error: t.status === 'done' ? 'already_done' : 'task_missed' });
      if (new Date(t.due_at) < new Date()) return json(res, 409, { error: 'task_missed' });
      const out = await sql.begin(async (tx) => {
        const [fresh] = await tx`update tasks set status = 'done', answer = ${answer}, completed_at = now() where id = ${t.id} and status = 'sent' returning id`;
        if (!fresh) return null;
        const [{ n }] = await tx`select count(*)::int as n from tasks where group_id = ${t.group_id} and giver_id = ${t.giver_id} and status = 'done'`;
        const [s] = await tx`select u.city, u.name, m.joined_at from users u left join members m on m.user_id = u.id and m.group_id = ${t.group_id} where u.id = ${t.giver_id}`;
        const clue = clueFor(n - 1, { city: s?.city, name: s?.name, joinedAt: s?.joined_at });
        await tx`update tasks set clue = ${clue} where id = ${t.id}`;
        await tx`insert into messages (group_id, giver_id, sender, body) values (${t.group_id}, ${t.giver_id}, 'receiver', ${`Task done (${t.title}): ${answer}`.slice(0, 500)})`;
        return clue;
      });
      if (!out) return json(res, 409, { error: 'already_done' });
      await notify(sql, { userId: t.giver_id, groupId: t.group_id, kind: 'task_done', title: 'Your task was completed', body: 'Your receiver answered. Check the chat.' });
      return json(res, 200, { ok: true, clue: out });
    }
    return json(res, 200, { task: { title: t.title, status: t.status, dueAt: t.due_at } });
  }

  const src = req.method === 'GET' ? req.query : req.body;
  const { groupId, side } = src || {};
  if (!isUuid(groupId) || !validSide(side)) return json(res, 400, { error: 'invalid_request' });
  const th = await findThread(sql, user.id, groupId, side);
  if (!th) return json(res, 404, { error: 'not_found' });

  if (req.method === 'POST') {
    if (side !== 'santa') return json(res, 403, { error: 'forbidden' });
    if (th.status !== 'running') return json(res, 409, { error: 'group_closed' });
    const title = taskTitle(req.body?.kind);
    if (!title) return json(res, 400, { error: 'invalid_task' });
    const [{ total, open }] = await sql`select count(*)::int as total, count(*) filter (where status = 'sent' and due_at > now())::int as open from tasks where group_id = ${groupId} and giver_id = ${user.id}`;
    if (total >= MAX_TASKS) return json(res, 409, { error: 'task_limit' });
    if (open > 0) return json(res, 409, { error: 'task_open' });
    const raw = randomBytes(18).toString('base64url');
    await sql`insert into tasks (group_id, giver_id, receiver_id, kind, title, token_hash, due_at)
      values (${groupId}, ${user.id}, ${th.receiverId}, ${req.body.kind}, ${title}, ${hash(raw)}, now() + ${TASK_HOURS + ' hours'}::interval)`;
    const origin = (process.env.APP_URL || '').replace(/\/$/, '');
    await notify(sql, { userId: th.receiverId, groupId, kind: 'task', email: true,
      title: 'Your Secret Santa sent you a mini-task',
      body: `“${title}”. Answer within ${TASK_HOURS} hours to unlock a clue about who they are: ${origin}/task/${raw}` });
  }

  const rows = side === 'santa'
    ? await sql`select ${sql.unsafe(PUBLIC)}, answer from tasks where group_id = ${groupId} and giver_id = ${user.id} order by created_at`
    : await sql`select ${sql.unsafe(PUBLIC)}, clue from tasks where group_id = ${groupId} and receiver_id = ${user.id} order by created_at`;
  json(res, 200, { tasks: rows, max: MAX_TASKS });
});

import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { notify } from '../_lib/notify.js';
import { findThread, validSide } from '../_lib/thread.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// The chat between a Santa and their receiver. The receiver only ever sees "Your Santa".
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const src = req.method === 'GET' ? req.query : req.body;
  const { groupId, side } = src || {};
  if (!isUuid(groupId) || !validSide(side)) return json(res, 400, { error: 'invalid_request' });
  const sql = db();
  const t = await findThread(sql, user.id, groupId, side);
  if (!t) return json(res, 404, { error: 'not_found' });

  if (req.method === 'POST') {
    if (t.status !== 'running' && t.status !== 'revealed') return json(res, 409, { error: 'group_closed' });
    const body = String(req.body?.body ?? '').trim();
    if (!body || body.length > 500) return json(res, 400, { error: 'invalid_message' });
    const [{ n }] = await sql`select count(*)::int as n from messages where group_id = ${groupId} and giver_id = ${t.giverId} and sender = ${side} and created_at > now() - interval '1 hour'`;
    if (n >= 30) return json(res, 429, { error: 'too_many_messages' });
    await sql`insert into messages (group_id, giver_id, sender, body) values (${groupId}, ${t.giverId}, ${side}, ${body})`;
    const [recent] = await sql`select 1 from notifications where user_id = ${t.peerId} and group_id = ${groupId} and kind = 'message' and created_at > now() - interval '10 minutes'`;
    if (!recent) {
      await notify(sql, { userId: t.peerId, groupId, kind: 'message',
        title: side === 'santa' ? 'A message from your Secret Santa' : 'Your gift receiver wrote back',
        body: 'Open the group to read it.' });
    }
  }

  const rows = await sql`select sender, body, created_at as "createdAt" from messages
    where group_id = ${groupId} and giver_id = ${t.giverId} and visible_to in ('both', ${side === 'santa' ? 'santa' : 'receiver'})
    order by created_at limit 200`;
  json(res, 200, {
    // The receiver's view of their Santa is anonymous until the reveal.
    peer: side === 'santa' || t.status === 'revealed' ? t.peerName : 'Your Santa',
    revealed: t.status === 'revealed',
    messages: rows.map((m) => ({ mine: m.sender === side, system: m.sender === 'system', body: m.body, createdAt: m.createdAt })),
  });
});

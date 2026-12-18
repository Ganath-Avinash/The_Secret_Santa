import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { notify } from '../_lib/notify.js';
import { findThread } from '../_lib/thread.js';
import { HINTS, MAX_HINTS } from '../../src/lib/hints.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// A receiver nudges their (anonymous) Santa with a ready-made hint. Only fixed phrases, so nothing can identify the receiver or be abused,
// and at most MAX_HINTS per pairing so it stays a nudge, not a stream.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const { groupId, hint } = req.body || {};
  if (!isUuid(groupId) || !Object.hasOwn(HINTS, hint)) return json(res, 400, { error: 'invalid_request' });
  const sql = db();
  const t = await findThread(sql, user.id, groupId, 'receiver');
  if (!t) return json(res, 404, { error: 'not_found' });
  if (t.status !== 'running') return json(res, 409, { error: 'group_closed' });
  const [{ n }] = await sql`select count(*)::int as n from messages where group_id = ${groupId} and giver_id = ${t.giverId} and sender = 'receiver' and body like 'Hint:%'`;
  if (n >= MAX_HINTS) return json(res, 429, { error: 'too_many_hints' });
  await sql`insert into messages (group_id, giver_id, sender, body) values (${groupId}, ${t.giverId}, 'receiver', ${'Hint: ' + HINTS[hint]})`;
  await notify(sql, { userId: t.peerId, groupId, kind: 'message', title: 'Your gift receiver left a hint', body: 'Open the group chat to read it.' });
  json(res, 200, { ok: true, left: MAX_HINTS - n - 1 });
});

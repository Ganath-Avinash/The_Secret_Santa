import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Serves a proof image. Allowed: the giver themselves, or the organizer of a private group (via memberId).
// The receiver can never fetch it, so it can't spoil the surprise.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const { groupId, memberId } = req.query || {};
  if (!isUuid(groupId) || (memberId && !isUuid(memberId))) return json(res, 400, { error: 'invalid_id' });
  const sql = db();

  let giverId = user.id;
  if (memberId) {
    const [m] = await sql`select m.user_id from members m join groups g on g.id = m.group_id
      where m.id = ${memberId} and m.group_id = ${groupId} and g.organizer_id = ${user.id} and g.kind = 'private'`;
    if (!m?.user_id) return json(res, 404, { error: 'not_found' });
    giverId = m.user_id;
  }
  const [p] = await sql`select proof, proof_type from purchases where group_id = ${groupId} and giver_id = ${giverId}`;
  if (!p) return json(res, 404, { error: 'not_found' });
  res.statusCode = 200;
  res.setHeader('Content-Type', p.proof_type);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.end(Buffer.from(p.proof));
});

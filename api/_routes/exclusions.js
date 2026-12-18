import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// "These two must not draw each other" rules. Organizer only, and only before the draw. Players never see them.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST', 'DELETE'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const q = req.method === 'POST' ? req.body : req.query;
  const { groupId, memberA, memberB } = q || {};
  if (![groupId, memberA, memberB].every(isUuid) || memberA === memberB) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [g] = await sql`select id, status from groups where id = ${groupId} and organizer_id = ${user.id} and kind = 'private'`;
  if (!g) return json(res, 404, { error: 'not_found' });
  if (g.status !== 'open') return json(res, 409, { error: 'group_closed' });
  const [a, b] = memberA < memberB ? [memberA, memberB] : [memberB, memberA];

  if (req.method === 'DELETE') {
    await sql`delete from exclusions where group_id = ${groupId} and member_a = ${a} and member_b = ${b}`;
    return json(res, 200, { ok: true });
  }
  const found = await sql`select id from members where group_id = ${groupId} and id in ${sql([a, b])} and is_participant and status <> 'removed'`;
  if (found.length !== 2) return json(res, 404, { error: 'not_found' });
  const [{ n }] = await sql`select count(*)::int as n from exclusions where group_id = ${groupId}`;
  if (n >= 40) return json(res, 409, { error: 'too_many_rules' });
  await sql`insert into exclusions (group_id, member_a, member_b) values (${groupId}, ${a}, ${b}) on conflict do nothing`;
  json(res, 200, { ok: true });
});

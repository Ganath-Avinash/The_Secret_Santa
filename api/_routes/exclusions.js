import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { randomInt } from 'node:crypto';
import { hardRules } from '../_lib/draw.js';
import { makeAssignments } from '../../src/lib/draw.js';
import { PRIVATE_MIN } from '../../src/lib/groups.js';

const randomFloat = () => randomInt(0, 2 ** 31) / 2 ** 31;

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
  // Early warning: with everyone who has joined so far, can a valid draw still exist? (People who join later may change the answer.)
  const people = await sql`select user_id from members where group_id = ${groupId} and status = 'joined' and is_participant and user_id is not null`;
  let warning = null;
  if (people.length >= PRIVATE_MIN) {
    const hard = await hardRules(sql, groupId);
    if (!makeAssignments(people.map((p) => p.user_id), randomFloat, hard)) warning = 'no_valid_draw';
  }
  json(res, 200, { ok: true, warning });
});

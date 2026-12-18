import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { ERROR_STATUS, joinAsParticipant, participantCount } from '../_lib/groups.js';
import { spliceLateJoiner } from '../_lib/late.js';
import { notify } from '../_lib/notify.js';

const validCode = (c) => /^[A-Za-z0-9]{6,32}$/.test(String(c || ''));

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const code = String(req.method === 'GET' ? req.query?.code : req.body?.code || '').toUpperCase();
  if (!validCode(code)) return json(res, 404, { error: 'not_found' });
  const sql = db();

  if (req.method === 'GET') {
    const [g] = await sql`select g.id, g.name, g.budget, g.status, g.max_size as "maxSize", g.late_join as "lateJoin", u.name as "organizerName"
      from groups g left join users u on u.id = g.organizer_id where g.invite_code = ${code} and g.kind = 'private'`;
    if (!g) return json(res, 404, { error: 'not_found' });
    const [mine] = await sql`select status from members where group_id = ${g.id} and user_id = ${user.id}`;
    return json(res, 200, { group: { ...g, participants: await participantCount(sql, g.id) }, myStatus: mine?.status ?? null });
  }

  const result = await sql.begin(async (tx) => {
    const [g] = await tx`select id, status, max_size, budget, late_join, previous_group_id from groups where invite_code = ${code} and kind = 'private' for update`;
    if (!g) return { error: 'not_found' };
    const r = await joinAsParticipant(tx, g, user);
    if (r.error) return r;
    const spliced = r.late && !r.already ? await spliceLateJoiner(tx, g.id, user) : null;
    // A failed splice must undo the membership too, so throw to roll the whole transaction back.
    if (spliced?.error) throw Object.assign(new Error(spliced.error), { joinError: spliced.error });
    return { ...r, groupId: g.id, spliced };
  }).catch((e) => { if (e.joinError) return { error: e.joinError }; throw e; });
  if (result.error) return json(res, ERROR_STATUS[result.error] || 409, { error: result.error });
  if (result.spliced?.giver) {
    const gid = result.groupId;
    await notify(sql, { userId: result.spliced.giver, groupId: gid, kind: 'repaired', title: 'Your receiver changed', body: 'Someone joined late, so you now have a new person to gift. Peek at their wishlist and mark your purchase again.' }).catch(() => {});
    await notify(sql, { userId: result.spliced.receiver, groupId: gid, kind: 'repaired', title: 'Your Secret Santa changed', body: 'A late joiner is now your Secret Santa, so your earlier Santa has a new match. Nothing for you to do.' }).catch(() => {});
  }
  json(res, 200, { groupId: result.groupId, already: Boolean(result.already), late: Boolean(result.late) });
});

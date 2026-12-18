import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Who gave to whom. After the reveal: everyone who took part, plus the organizer. Before it (running): only an organizer who is not playing,
// because they hold no match of their own to spoil. An organizer who also plays (O + P) sees pairings only at the reveal.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.query?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [g] = await sql`select g.status from groups g where g.id = ${groupId}
    and (
      (g.status = 'revealed' and (g.organizer_id = ${user.id} or exists (select 1 from assignments a where a.group_id = g.id and (a.giver_id = ${user.id} or a.receiver_id = ${user.id}))))
      or (g.status = 'running' and g.organizer_id = ${user.id}
          and not exists (select 1 from members m where m.group_id = g.id and m.user_id = ${user.id} and m.is_participant))
    )`;
  if (!g) return json(res, 404, { error: 'not_found' });
  const pairs = await sql`select s.name as santa, r.name as receiver, (a.giver_id = ${user.id}) as "mineAsSanta", (a.receiver_id = ${user.id}) as "mineAsReceiver"
    from assignments a join users s on s.id = a.giver_id join users r on r.id = a.receiver_id where a.group_id = ${groupId} order by s.name`;
  json(res, 200, { pairs, revealed: g.status === 'revealed' });
});

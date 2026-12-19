import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { newInviteCode } from '../_lib/groups.js';
import { canOrganize, validateGroupInput, PRIVATE_MAX, PRIVATE_MIN } from '../../src/lib/groups.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const sql = db();

  if (req.method === 'GET') {
    const groups = await sql`
      select g.id, g.name, g.kind, g.budget, g.status, g.max_size as "maxSize", g.created_at as "createdAt",
             (g.organizer_id = ${user.id}) as "isOrganizer",
             (select count(*)::int from members m where m.group_id = g.id and m.status = 'joined' and m.is_participant) as participants
      from groups g
      where g.organizer_id = ${user.id}
         or exists (select 1 from members m where m.group_id = g.id and m.user_id = ${user.id} and m.status = 'joined')
      order by g.created_at desc`;
    return json(res, 200, { groups });
  }

  if (!canOrganize(user.role)) return json(res, 403, { error: 'role_cannot_organize' });
  const { value, errors } = validateGroupInput(req.body);
  if (errors) return json(res, 400, { error: 'invalid_group', fields: errors });

  const [{ n }] = await sql`select count(*)::int as n from groups where organizer_id = ${user.id} and status = 'open'`;
  if (n >= 10) return json(res, 429, { error: 'too_many_open_groups' });

  const group = await sql.begin(async (tx) => {
    const [g] = await tx`insert into groups (name, kind, budget, description, organizer_id, invite_code, min_size, max_size)
      values (${value.name}, 'private', ${value.budget}, ${value.description}, ${user.id}, ${newInviteCode()}, ${PRIVATE_MIN}, ${PRIVATE_MAX}) returning id, name, budget, status`;
    // The organizer is always a member row; only O+P also takes part in the exchange.
    await tx`insert into members (group_id, user_id, email, status, is_organizer, is_participant, joined_at)
      values (${g.id}, ${user.id}, ${user.email}, 'joined', true, ${user.role === 'OP'}, now())`;
    return g;
  });
  json(res, 201, { group });
});

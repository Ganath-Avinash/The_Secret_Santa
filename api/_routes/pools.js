import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { drawReadyPools, } from '../_lib/draw.js';
import { ERROR_STATUS, joinAsParticipant, newInviteCode } from '../_lib/groups.js';
import { BUDGET_TIERS, PUBLIC_FILL_HOURS, PUBLIC_MAX, PUBLIC_MIN } from '../../src/lib/groups.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const sql = db();

  if (req.method === 'GET') {
    const open = await sql`
      select g.id, g.budget, g.fill_deadline as "fillDeadline",
             (select count(*)::int from members m where m.group_id = g.id and m.status = 'joined' and m.is_participant) as participants,
             exists (select 1 from members m where m.group_id = g.id and m.user_id = ${user.id} and m.status = 'joined') as joined
      from groups g where g.kind = 'public' and g.status = 'open' order by g.created_at`;
    const tiers = BUDGET_TIERS.map((tier) => {
      const pools = open.filter((p) => p.budget === tier);
      const mine = pools.find((p) => p.joined);
      const next = mine || pools.find((p) => p.participants < PUBLIC_MAX);
      return { tier, participants: next?.participants ?? 0, capacity: PUBLIC_MAX, min: PUBLIC_MIN, joinedGroupId: mine?.id ?? null, fillDeadline: next?.fillDeadline ?? null };
    });
    return json(res, 200, { tiers });
  }

  const tier = Number(req.body?.tier);
  if (!BUDGET_TIERS.includes(tier)) return json(res, 400, { error: 'invalid_tier' });

  const result = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${tier})`; // serialise joins per tier so pools fill in order
    const mine = await tx`select g.id from groups g join members m on m.group_id = g.id
      where g.kind = 'public' and g.status = 'open' and g.budget = ${tier} and m.user_id = ${user.id} and m.status = 'joined'`;
    if (mine.length) return { groupId: mine[0].id, already: true };

    let [g] = await tx`select g.id, g.status, g.max_size from groups g
      where g.kind = 'public' and g.status = 'open' and g.budget = ${tier}
        and (select count(*) from members m where m.group_id = g.id and m.status = 'joined' and m.is_participant) < g.max_size
        and not exists (select 1 from members m where m.group_id = g.id and lower(m.email) = lower(${user.email}))
      order by g.created_at limit 1 for update`;
    if (!g) {
      [g] = await tx`insert into groups (name, kind, budget, invite_code, min_size, max_size, fill_deadline)
        values (${`₹${tier} public group`}, 'public', ${tier}, ${newInviteCode()}, ${PUBLIC_MIN}, ${PUBLIC_MAX}, now() + ${PUBLIC_FILL_HOURS + ' hours'}::interval)
        returning id, status, max_size`;
    }
    const r = await joinAsParticipant(tx, g, user);
    return r.error ? r : { groupId: g.id };
  });
  if (result.error) return json(res, ERROR_STATUS[result.error] || 400, { error: result.error });
  await drawReadyPools(sql).catch((e) => console.error('auto-draw failed', e.message)); // a join may have just filled the pool
  json(res, 200, result);
});

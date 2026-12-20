import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { confirmDelivery } from '../_lib/reveal.js';
import { isUuid } from '../_lib/ids.js';

const ERR = { group_closed: 409, not_found: 404, already_confirmed: 409 };

// GET ?groupId   progress ("7 of 12 thank-yous") plus your own confirmation
// POST {groupId, thanks}   the receiver confirms the gift arrived; the last confirmation triggers the reveal
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.method === 'GET' ? req.query?.groupId : req.body?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [member] = await sql`select g.status, g.organizer_id from groups g where g.id = ${groupId}
    and (g.organizer_id = ${user.id} or exists (select 1 from members m where m.group_id = g.id and m.user_id = ${user.id} and m.status = 'joined'))`;
  if (!member) return json(res, 404, { error: 'not_found' });

  if (req.method === 'POST') {
    const thanks = String(req.body?.thanks ?? '').trim();
    if (thanks.length < 2 || thanks.length > 300) return json(res, 400, { error: 'invalid_thanks' });
    const r = await confirmDelivery(sql, { groupId, receiverId: user.id, thanks });
    if (r.error) return json(res, ERR[r.error] || 400, { error: r.error });
  }

  // Read the status after a confirmation, so the answer already says "revealed" when this was the last thank-you.
  const [now] = await sql`select status from groups where id = ${groupId}`;
  const [p] = await sql`select (select count(*) from assignments where group_id = ${groupId})::int as total,
    (select count(*) from deliveries where group_id = ${groupId})::int as confirmed`;
  const [mine] = await sql`select thanks, confirmed_at as "confirmedAt" from deliveries where group_id = ${groupId} and receiver_id = ${user.id}`;
  // The organizer may see who is still to confirm (names only, never who their Santa is).
  const pending = member.organizer_id === user.id
    ? await sql`select u.name from assignments a join users u on u.id = a.receiver_id where a.group_id = ${groupId}
        and not exists (select 1 from deliveries d where d.group_id = a.group_id and d.receiver_id = a.receiver_id) order by u.name`
    : [];
  json(res, 200, { total: p.total, confirmed: p.confirmed, mine: mine || null, pending: pending.map((x) => x.name), status: now?.status ?? member.status });
});

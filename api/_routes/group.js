import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { readiness } from '../_lib/draw.js';
import { isComplete } from '../../src/lib/wishlist.js';
import { isUuid } from '../_lib/ids.js';


export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'DELETE'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const id = req.query?.id;
  if (!isUuid(id)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();

  const [group] = await sql`select id, name, description, kind, budget, status, organizer_id, invite_code, min_size, max_size, fill_deadline, starts_at, wishlist_visibility, late_join, previous_group_id from groups where id = ${id}`;
  const [me] = group ? await sql`select id, is_organizer, is_participant, joined_at from members where group_id = ${id} and user_id = ${user.id} and status = 'joined'` : [];
  const isOrganizer = Boolean(group && group.organizer_id === user.id);
  // One 404 for "doesn't exist" and "not yours", so ids can't be probed.
  if (!group || (!isOrganizer && !me)) return json(res, 404, { error: 'not_found' });

  if (req.method === 'DELETE') {
    if (!isOrganizer) return json(res, 403, { error: 'forbidden' });
    if (group.status !== 'open') return json(res, 409, { error: 'group_closed' });
    await sql`update groups set status = 'cancelled' where id = ${id}`;
    return json(res, 200, { ok: true });
  }

  const rows = isOrganizer
    ? await sql`select m.id, m.email, m.status, m.is_organizer as "isOrganizer", m.is_participant as "isParticipant", u.name
                from members m left join users u on u.id = m.user_id where m.group_id = ${id} and m.status <> 'removed' order by m.is_organizer desc, m.invited_at`
    : await sql`select m.id, m.status, m.is_organizer as "isOrganizer", m.is_participant as "isParticipant", u.name
                from members m left join users u on u.id = m.user_id where m.group_id = ${id} and m.status = 'joined' order by m.joined_at`;
  const bought = await sql`select m.id as "memberId", p.price, p.item from purchases p join members m on m.group_id = p.group_id and m.user_id = p.giver_id where p.group_id = ${id}`;
  const boughtIds = new Map(bought.map((b) => [b.memberId, b]));
  // An organizer who also plays must not learn what others bought (an item or receipt can point at the receiver), so they get totals only.
  const organizerPlays = isOrganizer && Boolean(me?.is_participant);
  const participants = rows.filter((m) => m.status === 'joined' && m.isParticipant).length;

  const [asg] = await sql`select bool_or(giver_id = ${user.id}) as giver, bool_or(receiver_id = ${user.id}) as receiver from assignments where group_id = ${id}`;
  const ready = group.status === 'open' ? await readiness(sql, id) : [];
  const lacking = ready.filter((p) => !isComplete(p.items));
  json(res, 200, {
    readiness: { total: ready.length, lacking: lacking.length, names: isOrganizer ? lacking.map((p) => p.name) : [], meComplete: ready.some((p) => p.userId === user.id && isComplete(p.items)) },
    group: {
      id: group.id, name: group.name, description: group.description, kind: group.kind, budget: group.budget, status: group.status,
      startsAt: group.starts_at, minSize: group.min_size, maxSize: group.max_size, fillDeadline: group.fill_deadline, participants,
      inviteCode: isOrganizer && group.kind === 'private' ? group.invite_code : null,
      wishlistVisibility: group.wishlist_visibility, lateJoin: group.late_join, hasPrevious: Boolean(group.previous_group_id),
    },
    ...(isOrganizer ? { exclusions: await sql`select e.member_a as a, e.member_b as b from exclusions e where e.group_id = ${id}` } : {}),
    purchases: { count: bought.length, ...(isOrganizer ? { total: bought.reduce((s, b) => s + b.price, 0) } : {}) },
    sides: { santa: Boolean(asg?.giver), receiver: Boolean(asg?.receiver) },
    members: rows.map((m) => ({ ...m, isMe: m.id === me?.id, ...(isOrganizer ? { purchased: boughtIds.has(m.id), spent: organizerPlays ? null : boughtIds.get(m.id)?.price ?? null, item: organizerPlays ? null : boughtIds.get(m.id)?.item ?? null } : {}) })),
    me: { isOrganizer, isParticipant: Boolean(me?.is_participant), canSeeProofs: isOrganizer && !organizerPlays },
    lateJoiner: Boolean(me && group.starts_at && new Date(me.joined_at) > new Date(group.starts_at)),
  });
});

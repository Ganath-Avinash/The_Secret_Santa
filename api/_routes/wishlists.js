import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { loadPreviews, withPreview } from '../_lib/previews.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Everyone's wishlists, only for groups whose organizer chose "everyone can see wishlists", and only for people in the group.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.query?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [g] = await sql`select g.id, g.wishlist_visibility as v from groups g
    where g.id = ${groupId} and g.status <> 'cancelled' and (g.organizer_id = ${user.id} or exists (select 1 from members m where m.group_id = g.id and m.user_id = ${user.id} and m.status = 'joined'))`;
  if (!g || g.v !== 'everyone') return json(res, 404, { error: 'not_found' });
  const rows = await sql`select u.id as "userId", u.name, w.title, w.price, w.url, w.note
    from members m join users u on u.id = m.user_id left join wishlist_items w on w.group_id = m.group_id and w.user_id = m.user_id
    where m.group_id = ${groupId} and m.status = 'joined' and m.is_participant and m.user_id <> ${user.id} order by u.name, w.position`;
  const cards = await loadPreviews(sql, groupId);
  const by = new Map();
  for (const r of rows) {
    if (!by.has(r.userId)) by.set(r.userId, { name: r.name, items: [] });
    if (r.title) by.get(r.userId).items.push(withPreview(cards, r.userId, { title: r.title, price: r.price, url: r.url, note: r.note }));
  }
  json(res, 200, { people: [...by.values()] });
});

import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Organizer settings for a private group: who can see wishlists, and whether people may still join after the draw.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const { groupId, wishlistVisibility, lateJoin } = req.body || {};
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  if (wishlistVisibility !== undefined && !['santa', 'everyone'].includes(wishlistVisibility)) return json(res, 400, { error: 'invalid_setting' });
  if (lateJoin !== undefined && typeof lateJoin !== 'boolean') return json(res, 400, { error: 'invalid_setting' });
  const sql = db();
  const [g] = await sql`select status from groups where id = ${groupId} and organizer_id = ${user.id} and kind = 'private'`;
  if (!g) return json(res, 404, { error: 'not_found' });
  if (['revealed', 'cancelled'].includes(g.status)) return json(res, 409, { error: 'group_closed' });
  if (wishlistVisibility !== undefined) await sql`update groups set wishlist_visibility = ${wishlistVisibility} where id = ${groupId}`;
  if (lateJoin !== undefined) await sql`update groups set late_join = ${lateJoin} where id = ${groupId}`;
  json(res, 200, { ok: true });
});

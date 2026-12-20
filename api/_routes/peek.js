import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { notify } from '../_lib/notify.js';
import { PEEK_SECONDS } from '../../src/lib/peek.js';
import { loadPreviews, withPreview } from '../_lib/previews.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// A Santa peeks at their receiver's wishlist. The page shows it for PEEK_SECONDS, and the receiver gets an
// anonymous "someone peeked" alert (at most one per 10 minutes, so it can't be used to spam them).
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.body?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [a] = await sql`select a.receiver_id, g.name, g.status from assignments a join groups g on g.id = a.group_id
    where a.group_id = ${groupId} and a.giver_id = ${user.id}`;
  if (!a || a.status !== 'running') return json(res, 404, { error: 'not_found' });
  const rows = await sql`select id, title, url, price, note from wishlist_items where group_id = ${groupId} and user_id = ${a.receiver_id} order by position`;
  const cards = await loadPreviews(sql, groupId, a.receiver_id);
  const items = rows.map((r) => withPreview(cards, a.receiver_id, r));
  const [pref] = await sql`select about from gift_prefs where group_id = ${groupId} and user_id = ${a.receiver_id}`;
  const [recent] = await sql`select 1 from notifications where user_id = ${a.receiver_id} and group_id = ${groupId} and kind = 'peek' and created_at > now() - interval '10 minutes'`;
  if (!recent) {
    await notify(sql, { userId: a.receiver_id, groupId, kind: 'peek', title: 'Someone peeked at your wishlist',
      body: `Your Secret Santa in ${a.name} just looked at your wishlist for ${PEEK_SECONDS} seconds. Who could it be?` });
  }
  json(res, 200, { items, about: pref?.about ?? '', seconds: PEEK_SECONDS });
});

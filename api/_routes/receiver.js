import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// The ONLY place an assignment is read: you get the person you give to, never who gives to you.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.query?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [row] = await sql`select a.receiver_id, u.name from assignments a join users u on u.id = a.receiver_id
    where a.group_id = ${groupId} and a.giver_id = ${user.id}`;
  if (!row) return json(res, 404, { error: 'not_found' });
  const items = await sql`select id, title, url, price, note from wishlist_items where group_id = ${groupId} and user_id = ${row.receiver_id} order by position`;
  json(res, 200, { receiver: { name: row.name }, items });
});

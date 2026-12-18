import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const sql = db();
  if (req.method === 'POST') {
    const id = req.body?.id;
    if (id && !isUuid(id)) return json(res, 400, { error: 'invalid_id' });
    if (id) await sql`update notifications set read_at = now() where id = ${id} and user_id = ${user.id} and read_at is null`;
    else await sql`update notifications set read_at = now() where user_id = ${user.id} and read_at is null`;
  }
  const items = await sql`select id, group_id as "groupId", kind, title, body, created_at as "createdAt", (read_at is not null) as read
    from notifications where user_id = ${user.id} order by created_at desc limit 30`;
  const [{ n }] = await sql`select count(*)::int as n from notifications where user_id = ${user.id} and read_at is null`;
  json(res, 200, { items, unread: n });
});

import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Who you give to: their name, and (while gifts are in play) the address to send the gift to. Their wishlist is read through /peek, which alerts them.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.query?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [row] = await sql`select a.receiver_id, g.status, u.name, u.phone, u.address_line as "addressLine", u.city, u.state, u.pincode
    from assignments a join users u on u.id = a.receiver_id join groups g on g.id = a.group_id
    where a.group_id = ${groupId} and a.giver_id = ${user.id}`;
  if (!row) return json(res, 404, { error: 'not_found' });
  // The delivery address is shared with the Santa only while gifts are in play, and only with them.
  const ship = row.status === 'running' ? { addressLine: row.addressLine, city: row.city, state: row.state, pincode: row.pincode, phone: row.phone } : null;
  json(res, 200, { receiver: { name: row.name, ship } });
});

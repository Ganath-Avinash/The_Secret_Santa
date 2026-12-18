import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { drawGroup } from '../_lib/draw.js';
import { notifyDrawn } from '../_lib/notify.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));
const STATUS = { not_found: 404, group_closed: 409, not_enough_members: 409, wishlists_incomplete: 409, no_valid_draw: 409 };

// The organizer of a private group runs the draw. (Public pools are drawn automatically in Phase 6.)
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.body?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [g] = await sql`select id from groups where id = ${groupId} and organizer_id = ${user.id} and kind = 'private'`;
  if (!g) return json(res, 404, { error: 'not_found' });
  const r = await sql.begin((tx) => drawGroup(tx, groupId));
  if (r.error) return json(res, STATUS[r.error] || 400, r);
  await notifyDrawn(sql, groupId).catch((e) => console.error('notify failed', e.message));
  json(res, 200, { ok: true });
});

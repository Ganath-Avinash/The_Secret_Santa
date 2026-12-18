import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { cancelGroup } from '../_lib/repair.js';

// Emergency cancellation: the organizer closes a group that has not finished.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = String(req.body?.groupId ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(groupId)) return json(res, 400, { error: 'invalid_id' });
  const r = await cancelGroup(db(), { groupId, organizerId: user.id });
  if (r.error) return json(res, 404, { error: 'not_found' });
  json(res, 200, { ok: true });
});

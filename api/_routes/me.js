import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { validateProfilePatch } from '../_lib/profile.js';
import { currentUser } from '../_lib/session.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'PATCH'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  if (req.method === 'GET') return json(res, 200, { user });

  // PATCH: only whitelisted profile fields; email and id can never be changed here.
  const { value, errors } = validateProfilePatch(req.body || {});
  if (errors) return json(res, 400, { error: 'invalid_profile', fields: errors });
  if (Object.keys(value).length) {
    await db()`update users set ${db()(value)} where id = ${user.id}`;
  }
  json(res, 200, { user: await currentUser(req) });
});

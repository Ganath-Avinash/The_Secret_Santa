import { allow, handler, json } from './_lib/http.js';
import { currentUser } from './_lib/session.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  json(res, 200, { user });
});

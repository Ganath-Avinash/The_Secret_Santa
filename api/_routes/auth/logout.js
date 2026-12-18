import { allow, handler, json } from '../../_lib/http.js';
import { endSession } from '../../_lib/session.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  endSession(res);
  json(res, 200, { ok: true });
});

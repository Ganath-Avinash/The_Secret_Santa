import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const checks = { api: true, db: false };
  try {
    await db()`select 1`;
    checks.db = true;
  } catch (err) {
    console.error('health db check failed:', err.message);
  }
  json(res, checks.db ? 200 : 503, { ok: checks.db, checks, time: new Date().toISOString() });
});

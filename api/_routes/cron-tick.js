import { timingSafeEqual } from 'node:crypto';
import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { drawReadyPools } from '../_lib/draw.js';
import { revealStaleGroups } from '../_lib/reveal.js';
import { markMissedTasks, sendBuyReminders, sendWishlistReminders } from '../_lib/notify.js';

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Daily job (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`). Add more scheduled work here in later phases.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET'])) return;
  const secret = process.env.CRON_SECRET;
  const given = String(req.headers?.authorization || '').replace(/^Bearer /, '');
  if (!secret || !same(given, secret)) return json(res, 401, { error: 'unauthorized' });
  const sql = db();
  const drawn = await drawReadyPools(sql);
  const reminded = await sendBuyReminders(sql);
  const wishlistReminded = await sendWishlistReminders(sql);
  const missed = await markMissedTasks(sql);
  const revealed = await revealStaleGroups(sql);
  json(res, 200, { ok: true, drawn, reminded, wishlistReminded, missed, revealed });
});

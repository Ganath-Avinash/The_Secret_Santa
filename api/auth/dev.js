import { createHash, timingSafeEqual } from 'node:crypto';
import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { startSession } from '../_lib/session.js';

// DEV-ONLY sign in. Exists only while DEV_ADMIN_KEY (>= 12 chars) is set in the environment.
// Remove the variable (or this file) before real users arrive. Only @secretsanta.dev addresses are allowed,
// so it can never be used to enter a real person's account.
const DEV_DOMAIN = '@secretsanta.dev';
const enabled = () => (process.env.DEV_ADMIN_KEY || '').length >= 12;
const sha = (s) => createHash('sha256').update(String(s)).digest();
const keyOk = (k) => timingSafeEqual(sha(k), sha(process.env.DEV_ADMIN_KEY));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  if (req.method === 'GET') return json(res, 200, { enabled: enabled() });
  if (!enabled()) return json(res, 404, { error: 'not_found' });

  const email = String(req.body?.email || 'admin' + DEV_DOMAIN).trim().toLowerCase();
  if (!email.endsWith(DEV_DOMAIN) || !/^[a-z0-9._+-]{1,40}@secretsanta\.dev$/.test(email)) return json(res, 400, { error: 'invalid_email' });
  if (!keyOk(req.body?.key ?? '')) { await sleep(800); return json(res, 401, { error: 'wrong_key' }); }

  const sql = db();
  let [user] = await sql`select id from users where lower(email) = ${email}`;
  if (!user) {
    const local = email.split('@')[0];
    const name = local === 'admin' ? 'Dev Admin' : local.replace(/[._+-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    // New dev users start fully onboarded (Organizer + Participant with an address) so they can jump straight in.
    [user] = await sql`insert into users (name, email, role, phone, address_line, city, state, pincode)
      values (${name}, ${email}, 'OP', '9000000000', '1 Dev Street', 'Chennai', 'Tamil Nadu', '600001') returning id`;
  }
  await startSession(res, user.id);
  json(res, 200, { ok: true });
});

import { db } from '../../_lib/db.js';
import { allow, clientIp, handler, json } from '../../_lib/http.js';
import { generateCode, hashCode, isEmail, normalizeEmail, OTP_MAX_REQUESTS, OTP_MAX_REQUESTS_PER_IP, OTP_TTL_MS } from '../../_lib/otp.js';
import { otpEmail, sendMail } from '../../_lib/mail.js';

// Per-address bookkeeping lives in otp_codes.ip (migration 013). If that column has not been added yet the checks are skipped, so sign-in
// keeps working during a deploy that runs before the migration.
const missingColumn = (e) => e?.code === '42703';

// Always answers { ok: true } for a valid email so the endpoint can't be used to learn who has an account.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const email = normalizeEmail(req.body?.email);
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!isEmail(email)) return json(res, 400, { error: 'invalid_email' });

  const sql = db();
  const [{ n }] = await sql`select count(*)::int as n from otp_codes where lower(email) = ${email} and created_at > now() - interval '10 minutes'`;
  if (n >= OTP_MAX_REQUESTS) return json(res, 429, { error: 'too_many_requests' });

  const ip = clientIp(req);
  try {
    const [{ n: byIp }] = await sql`select count(*)::int as n from otp_codes where ip = ${ip} and created_at > now() - interval '1 hour'`;
    if (byIp >= OTP_MAX_REQUESTS_PER_IP) return json(res, 429, { error: 'too_many_requests' });
  } catch (e) { if (!missingColumn(e)) throw e; }

  const [existing] = await sql`select name from users where lower(email) = ${email}`;
  const code = generateCode();
  const hash = hashCode(code, email);
  const expires = new Date(Date.now() + OTP_TTL_MS);
  let row;
  try { [row] = await sql`insert into otp_codes (email, code_hash, expires_at, ip) values (${email}, ${hash}, ${expires}, ${ip}) returning id`; }
  catch (e) {
    if (!missingColumn(e)) throw e;
    [row] = await sql`insert into otp_codes (email, code_hash, expires_at) values (${email}, ${hash}, ${expires}) returning id`;
  }
  try {
    await sendMail({ to: email, ...otpEmail(existing?.name || name, code) });
  } catch (err) {
    // A code that never reached the user must not count toward the rate limit or stay valid.
    await sql`delete from otp_codes where id = ${row.id}`;
    throw err;
  }
  json(res, 200, { ok: true });
});

import { db } from '../../_lib/db.js';
import { allow, handler, json } from '../../_lib/http.js';
import { generateCode, hashCode, isEmail, normalizeEmail, OTP_MAX_REQUESTS, OTP_TTL_MS } from '../../_lib/otp.js';
import { otpEmail, sendMail } from '../../_lib/mail.js';

// Always answers { ok: true } for a valid email so the endpoint can't be used to learn who has an account.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const email = normalizeEmail(req.body?.email);
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!isEmail(email)) return json(res, 400, { error: 'invalid_email' });

  const sql = db();
  const [{ n }] = await sql`select count(*)::int as n from otp_codes where lower(email) = ${email} and created_at > now() - interval '10 minutes'`;
  if (n >= OTP_MAX_REQUESTS) return json(res, 429, { error: 'too_many_requests' });

  const [existing] = await sql`select name from users where lower(email) = ${email}`;
  const code = generateCode();
  const [row] = await sql`insert into otp_codes (email, code_hash, expires_at) values (${email}, ${hashCode(code, email)}, ${new Date(Date.now() + OTP_TTL_MS)}) returning id`;
  try {
    await sendMail({ to: email, ...otpEmail(existing?.name || name, code) });
  } catch (err) {
    // A code that never reached the user must not count toward the rate limit or stay valid.
    await sql`delete from otp_codes where id = ${row.id}`;
    throw err;
  }
  json(res, 200, { ok: true });
});

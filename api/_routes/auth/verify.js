import { db } from '../../_lib/db.js';
import { allow, handler, json } from '../../_lib/http.js';
import { codeMatches, isCode, isEmail, normalizeEmail, OTP_MAX_ATTEMPTS } from '../../_lib/otp.js';
import { startSession } from '../../_lib/session.js';

export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const email = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || '').trim();
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!isEmail(email) || !isCode(code)) return json(res, 400, { error: 'invalid_input' });

  const sql = db();
  // Only the newest unused code counts; older ones are dead the moment a new one is requested.
  const [otp] = await sql`select id, code_hash, attempts, expires_at from otp_codes
    where lower(email) = ${email} and used_at is null order by created_at desc limit 1`;
  if (!otp || otp.expires_at < new Date()) return json(res, 400, { error: 'code_expired' });
  // Count the attempt first, atomically, so parallel guesses can't slip past the limit.
  const [tried] = await sql`update otp_codes set attempts = attempts + 1 where id = ${otp.id} and attempts < ${OTP_MAX_ATTEMPTS} returning attempts`;
  if (!tried) return json(res, 429, { error: 'too_many_attempts' });
  if (!codeMatches(code, email, otp.code_hash)) return json(res, 400, { error: 'wrong_code' });

  // Unknown email with no name: tell the UI to switch to sign up, without burning the code.
  let [user] = await sql`select id, name, email, role from users where lower(email) = ${email}`;
  if (!user && !name) return json(res, 400, { error: 'name_required' });

  // Atomic single use: only one request can flip used_at.
  const used = await sql`update otp_codes set used_at = now() where id = ${otp.id} and used_at is null returning id`;
  if (!used.length) return json(res, 400, { error: 'code_expired' });

  if (!user) {
    [user] = await sql`insert into users (name, email) values (${name}, ${email}) returning id, name, email, role`;
  }
  await startSession(res, user.id);
  json(res, 200, { user });
});

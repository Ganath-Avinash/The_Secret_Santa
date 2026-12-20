import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_REQUESTS = 5; // per email per 10 minutes
export const OTP_MAX_REQUESTS_PER_IP = 20; // per client address per hour: stops one machine mailing codes to many strangers

export const normalizeEmail = (e) => String(e || '').trim().toLowerCase();
export const isEmail = (e) => /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254;
export const isCode = (c) => /^\d{6}$/.test(String(c || ''));

export const generateCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

// HMAC keyed by the server secret and bound to the email, so a leaked table can't be brute-forced offline cheaply
// and a code for one email never validates for another.
export function hashCode(code, email, secret = process.env.SESSION_SECRET) {
  return createHmac('sha256', secret).update(`${normalizeEmail(email)}:${code}`).digest('hex');
}

export function codeMatches(code, email, storedHash, secret) {
  const a = Buffer.from(hashCode(code, email, secret), 'hex');
  const b = Buffer.from(String(storedHash), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

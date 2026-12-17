import { SignJWT, jwtVerify } from 'jose';
import { db } from './db.js';

const COOKIE = 'ss_session';
const MAX_AGE = 14 * 24 * 3600;
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET || '');

export async function startSession(res, userId) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(userId)
    .setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(key());
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}${secure}`);
}

export function endSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function readCookie(req, name) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? m.slice(name.length + 1) : null;
}

// Returns the signed-in user row or null. Never trusts anything but the signed cookie.
export async function currentUser(req) {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const [u] = await db()`select id, name, email, role, phone, address_line as "addressLine", city, state, pincode, created_at as "createdAt" from users where id = ${payload.sub}`;
    return u || null;
  } catch {
    return null;
  }
}

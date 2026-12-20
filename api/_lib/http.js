import { DB_MAX_CONNECTIONS, resetDb } from './db.js';

// Tiny helpers so every endpoint answers JSON the same way and never leaks internals.
export function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function allow(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  json(res, 405, { error: 'method_not_allowed' });
  return false;
}

// Wrap a handler: catches errors, logs server side, returns a generic 500.
// Per-instance write limiter: a runaway client (or script) gets 429 instead of hammering the database.
const WRITE_LIMIT = 90; // writes per minute per client
const hits = new Map();
// The caller's address. On Vercel the platform sets x-forwarded-for itself (a client-sent value is replaced), so its first entry is the client.
export const clientIp = (req) => String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim().slice(0, 64);

export function tooManyWrites(req) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  const ip = clientIp(req);
  const now = Date.now();
  const e = hits.get(ip);
  if (!e || now - e.start > 60000) { hits.set(ip, { start: now, n: 1 }); if (hits.size > 5000) hits.clear(); return false; }
  return ++e.n > WRITE_LIMIT;
}

// Cross-site writes are refused: a browser always sends Origin on POST/PUT/PATCH/DELETE, and it must be our own host
// (or APP_URL, or another localhost port in development). Requests without Origin (scripts, cron) are not browser-driven.
export function foreignOrigin(req) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  const origin = req.headers?.origin;
  if (!origin) return false;
  let host;
  try { host = new URL(origin).hostname; } catch { return true; }
  const mine = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '').split(':')[0];
  let app = '';
  try { app = new URL(process.env.APP_URL || '').hostname; } catch { /* unset */ }
  const local = (x) => x === 'localhost' || x === '127.0.0.1';
  return !(host === mine || host === app || (local(host) && local(mine)));
}

export const REQUEST_TIMEOUT_MS = 12000;

// The database pooler stalls whenever more queries are queued than there are connections (see db.js), so at most
// DB_MAX_CONNECTIONS requests run at once per instance; extra requests wait their turn here instead.
let active = 0;
const waiters = [];
const acquire = async () => { if (active >= DB_MAX_CONNECTIONS) await new Promise((r) => waiters.push(r)); active++; };
const release = () => { active--; waiters.shift()?.(); };

export function handler(fn) {
  return async (req, res) => {
    if (foreignOrigin(req)) return json(res, 403, { error: 'forbidden_origin' });
    if (tooManyWrites(req)) return json(res, 429, { error: 'rate_limited' });
    let held = false;
    const free = () => { if (held) { held = false; release(); } };
    // A request that hangs (for example on a dead database socket) is answered with 503 and the pool is rebuilt, so the next try works.
    const timer = setTimeout(() => {
      if (res.writableEnded) return;
      console.error('request timed out', req.method, req.url);
      resetDb();
      json(res, 503, { error: 'timeout' });
      free();
    }, REQUEST_TIMEOUT_MS);
    try {
      await acquire(); held = true;
      if (res.writableEnded) return;
      await fn(req, res);
    } catch (err) {
      // A request the caller got wrong is not our failure: malformed JSON (the platform throws with a 4xx statusCode) and values the
      // database refuses to cast (22P02 invalid text representation, e.g. a bad id) answer 400, everything else is a logged 500.
      const bad = (err?.statusCode >= 400 && err.statusCode < 500) || err?.code === '22P02';
      if (!bad) console.error(err);
      if (!res.writableEnded) json(res, bad ? 400 : 500, { error: bad ? 'bad_request' : 'server_error' });
    } finally {
      clearTimeout(timer);
      free();
    }
  };
}

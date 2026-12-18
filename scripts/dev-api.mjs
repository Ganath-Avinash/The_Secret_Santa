// Local stand-in for Vercel's function runtime: serves /api/** through the same router on :3001 (Vite proxies to it).
// Usage: npm run dev:local (starts this + vite). Not used in production.
import http from 'node:http';
import { handleApi } from '../api/_lib/router.js';

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let raw = ''; for await (const c of req) raw += c;
  try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
  req.query = Object.fromEntries(url.searchParams);
  await handleApi(req, res);
}).listen(3001, () => console.log('api on http://localhost:3001'));

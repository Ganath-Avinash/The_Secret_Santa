// Local stand-in for Vercel's function runtime: serves /api/** from ./api on :3001 (Vite proxies to it).
// Usage: npm run dev:local (starts this + vite). Not used in production.
import http from 'node:http';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve('api');
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const clean = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const file = path.join(root, clean + '.js');
  if (!clean || clean.startsWith('_') || clean.includes('..') || !existsSync(file)) { res.statusCode = 404; return res.end('{"error":"not_found"}'); }
  let raw = ''; for await (const c of req) raw += c;
  try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
  req.query = Object.fromEntries(url.searchParams);
  const mod = await import(pathToFileURL(file).href);
  await mod.default(req, res);
}).listen(3001, () => console.log('api on http://localhost:3001'));

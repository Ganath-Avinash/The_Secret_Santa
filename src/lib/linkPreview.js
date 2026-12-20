// Link previews ("social cards") for wishlist links. SERVER ONLY: never import this from browser code.
//
// When someone saves a wishlist item with a link, the server fetches that page once, reads its Open Graph tags
// (title, site name, image), and stores a small copy of the image next to the item. The Santa's browser then
// only ever talks to us, never to the shop, so a Santa peeking at a list does not reveal themselves to a seller.
//
// Because the server fetches an address a user typed, this is a classic SSRF risk. The rules below are the defence:
//   * only http/https on ports 80/443
//   * the hostname is resolved by us, every address must be public, and the connection is pinned to that address
//     (so a DNS answer cannot change between the check and the request: "DNS rebinding")
//   * redirects are followed by hand, at most 3, and every hop is checked again
//   * hard limits on time and bytes, and only real raster images are kept (never SVG)
// Everything here fails soft: any problem returns null and the wishlist item simply shows without a card.
import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

export const LIMITS = { pageBytes: 400_000, imageBytes: 120_000, hops: 3, requestMs: 4000, totalMs: 7000 };
const UA = 'Mozilla/5.0 (compatible; SecretSantaLinkPreview/1.0)';

// ---- address checks (pure) ----
const v4 = (ip) => ip.split('.').map(Number);
export function isPublicIPv4(ip) {
  const [a, b, c] = v4(ip);
  if ([a, b, c].some((n) => !Number.isInteger(n))) return false;
  if (a === 0 || a === 10 || a === 127) return false;            // this network, private, loopback
  if (a === 100 && b >= 64 && b <= 127) return false;            // carrier-grade NAT
  if (a === 169 && b === 254) return false;                      // link-local, incl. cloud metadata 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return false;             // private
  if (a === 192 && b === 168) return false;                      // private
  if (a === 192 && b === 0 && c === 0) return false;             // IETF protocol assignments
  if (a === 192 && b === 0 && c === 2) return false;             // documentation
  if (a === 198 && (b === 18 || b === 19)) return false;         // benchmarking
  if (a === 198 && b === 51 && c === 100) return false;          // documentation
  if (a === 203 && b === 0 && c === 113) return false;           // documentation
  if (a >= 224) return false;                                    // multicast, reserved, broadcast
  return true;
}
export function isPublicIPv6(ip) {
  const s = ip.toLowerCase();
  const mapped = s.match(/^(?:::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/); // IPv4-mapped or -compatible
  if (mapped) return isPublicIPv4(mapped[1]);
  const mappedHex = s.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/); // same, written in hex
  if (mappedHex) { const n = (parseInt(mappedHex[1], 16) << 16) | parseInt(mappedHex[2], 16); return isPublicIPv4([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')); }
  if (s === '::' || s === '::1') return false;
  if (/^f[cd]/.test(s)) return false;                            // unique local fc00::/7
  if (/^fe[89ab]/.test(s)) return false;                         // link-local fe80::/10
  if (/^ff/.test(s)) return false;                               // multicast
  if (/^2001:0?db8:/.test(s)) return false;                      // documentation
  if (/^64:ff9b:/.test(s)) return false;                         // NAT64: can point at private v4, so refuse
  return true;
}
export function isPublicAddress(ip) {
  const f = net.isIP(ip);
  return f === 4 ? isPublicIPv4(ip) : f === 6 ? isPublicIPv6(ip) : false;
}

// ---- HTML parsing (pure) ----
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return ENT[e.toLowerCase()] ?? m;
});
const clean = (s, max) => decode(String(s ?? '')).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function parseMeta(html, baseUrl) {
  const head = String(html).slice(0, LIMITS.pageBytes).replace(/<script[\s\S]*?<\/script>/gi, '');
  const meta = {};
  for (const tag of head.match(/<meta\s[^>]*>/gi) || []) {
    const attrs = {};
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) attrs[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? '';
    const key = (attrs.property || attrs.name || '').toLowerCase();
    if (key && attrs.content && !(key in meta)) meta[key] = attrs.content;
  }
  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = clean(meta['og:title'] || meta['twitter:title'] || titleTag, 120);
  const site = clean(meta['og:site_name'], 60);
  let image = null;
  const rawImg = meta['og:image:secure_url'] || meta['og:image'] || meta['twitter:image'] || meta['twitter:image:src'];
  if (rawImg) { try { const u = new URL(decode(rawImg).trim(), baseUrl); if (/^https?:$/.test(u.protocol)) image = u.href; } catch { /* ignore */ } }
  return { title: title || null, site: site || null, image };
}

// ---- guarded fetch ----
async function resolvePublic(host) {
  const bare = host.replace(/^\[|\]$/g, '');
  const list = net.isIP(bare) ? [{ address: bare, family: net.isIP(bare) }] : await dns.lookup(bare, { all: true });
  if (!list.length || !list.every((a) => isPublicAddress(a.address))) throw new Error('blocked_address');
  return list[0];
}

function once(url, { maxBytes, accept }) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch { return reject(new Error('bad_url')); }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return reject(new Error('bad_url'));
    const port = u.port || (u.protocol === 'https:' ? '443' : '80');
    if (port !== '80' && port !== '443') return reject(new Error('bad_port'));
    resolvePublic(u.hostname).then((addr) => {
      const mod = u.protocol === 'https:' ? https : http;
      const req = mod.request(u, {
        method: 'GET',
        headers: { 'user-agent': UA, accept, 'accept-language': 'en', 'accept-encoding': 'identity' },
        // Pin the connection to the address we just validated; the library never does its own DNS lookup.
        lookup: (_h, opts, cb) => (opts?.all ? cb(null, [{ address: addr.address, family: addr.family }]) : cb(null, addr.address, addr.family)),
        timeout: LIMITS.requestMs,
      }, (res) => {
        const status = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) { res.resume(); return resolve({ redirect: new URL(res.headers.location, u).href }); }
        if (status !== 200) { res.resume(); return reject(new Error('status_' + status)); }
        const len = Number(res.headers['content-length']);
        const cap = maxBytes;
        const chunks = []; let got = 0;
        if (Number.isFinite(len) && len > cap && accept.startsWith('image')) { res.destroy(); return reject(new Error('too_big')); }
        res.on('data', (c) => {
          got += c.length;
          if (got > cap) { // HTML: the tags we want are near the top, so a truncated page is fine. Images must be whole.
            res.destroy();
            return accept.startsWith('image') ? reject(new Error('too_big')) : resolve({ body: Buffer.concat(chunks), type: String(res.headers['content-type'] || ''), url: u.href });
          }
          chunks.push(c);
        });
        res.on('end', () => resolve({ body: Buffer.concat(chunks), type: String(res.headers['content-type'] || ''), url: u.href }));
        res.on('error', reject);
      });
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.on('error', reject);
      req.end();
    }, reject);
  });
}

async function fetchGuarded(url, opts) {
  let cur = url;
  for (let hop = 0; hop <= LIMITS.hops; hop++) {
    const r = await once(cur, opts);
    if (!r.redirect) return r;
    cur = r.redirect;
  }
  throw new Error('too_many_redirects');
}

// Real raster formats only, judged by the bytes themselves, not by what the server claims.
export function sniffImage(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (b.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

const withDeadline = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('deadline')), ms).unref?.())]);

// One link in, one small card out ({ title, site, image }), or null. `image` is a data: URI of a small, sniffed image.
export async function buildPreview(url) {
  try {
    return await withDeadline((async () => {
      const page = await fetchGuarded(url, { maxBytes: LIMITS.pageBytes, accept: 'text/html,application/xhtml+xml' });
      if (!/html/i.test(page.type)) return null;
      const meta = parseMeta(page.body.toString('utf8'), page.url);
      let image = null;
      if (meta.image) {
        try {
          const img = await fetchGuarded(meta.image, { maxBytes: LIMITS.imageBytes, accept: 'image/*' });
          const type = sniffImage(img.body);
          if (type) image = `data:${type};base64,${img.body.toString('base64')}`;
        } catch { /* a missing image is fine: the card just has no picture */ }
      }
      if (!meta.title && !image) return null;
      return { title: meta.title, site: meta.site, image };
    })(), LIMITS.totalMs);
  } catch { return null; }
}

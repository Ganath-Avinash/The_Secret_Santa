export const WISH_MIN = 3;
export const WISH_MAX = 10;
export const URL_MAX = 2000;

// Amazon product links arrive with long tracking tails (ref=..., _encoding=..., sr=...). Keep only the part that
// identifies the product so the link is short, tidy and safe to store. Any other link is left exactly as typed.
export function tidyUrl(raw) {
  try {
    const u = new URL(raw);
    if (/^(www\.)?amazon\.[a-z.]+$/i.test(u.hostname)) {
      const m = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i);
      if (m) return `${u.protocol}//${u.hostname}/dp/${m[1].toUpperCase()}`;
    }
  } catch { /* not a URL; validation reports it */ }
  return raw;
}

// Validates a list of raw items against a group's budget. Returns { items, errors } where
// errors is an array (same index as input) of { field: message } or null, plus `list` for list-level problems.
export function validateWishlist(raw, budget) {
  if (!Array.isArray(raw)) return { items: [], errors: [], list: 'Wishlist must be a list.' };
  if (raw.length > WISH_MAX) return { items: [], errors: [], list: `At most ${WISH_MAX} items.` };
  const items = [];
  const errors = raw.map((r) => {
    const e = {};
    const title = String(r?.title ?? '').trim();
    const url = tidyUrl(String(r?.url ?? '').trim());
    const note = String(r?.note ?? '').trim();
    const price = Number(r?.price);
    if (title.length < 2 || title.length > 100) e.title = 'Give it a name (2 to 100 characters).';
    if (!Number.isInteger(price) || price <= 0) e.price = 'Enter a whole-rupee price.';
    else if (price > budget) e.price = `Must be ₹${budget} or less.`;
    if (url) {
      let ok = false;
      try { ok = /^https?:$/.test(new URL(url).protocol); } catch { /* invalid */ }
      if (!ok) e.url = 'Use a full http(s) link.';
      else if (url.length > URL_MAX) e.url = 'That link is too long. Paste the plain product page address.';
    }
    if (note.length > 200) e.note = 'Keep the note under 200 characters.';
    items.push({ title, url: url || null, price, note: note || null });
    return Object.keys(e).length ? e : null;
  });
  return { items, errors, list: null };
}
export const hasErrors = (v) => Boolean(v.list) || v.errors.some(Boolean);
export const isComplete = (n) => n >= WISH_MIN && n <= WISH_MAX;

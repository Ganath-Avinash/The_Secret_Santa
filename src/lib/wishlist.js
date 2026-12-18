export const WISH_MIN = 3;
export const WISH_MAX = 10;

// Validates a list of raw items against a group's budget. Returns { items, errors } where
// errors is an array (same index as input) of { field: message } or null, plus `list` for list-level problems.
export function validateWishlist(raw, budget) {
  if (!Array.isArray(raw)) return { items: [], errors: [], list: 'Wishlist must be a list.' };
  if (raw.length > WISH_MAX) return { items: [], errors: [], list: `At most ${WISH_MAX} items.` };
  const items = [];
  const errors = raw.map((r) => {
    const e = {};
    const title = String(r?.title ?? '').trim();
    const url = String(r?.url ?? '').trim();
    const note = String(r?.note ?? '').trim();
    const price = Number(r?.price);
    if (title.length < 2 || title.length > 100) e.title = 'Give it a name (2 to 100 characters).';
    if (!Number.isInteger(price) || price <= 0) e.price = 'Enter a whole-rupee price.';
    else if (price > budget) e.price = `Must be ₹${budget} or less.`;
    if (url) {
      let ok = false;
      try { ok = /^https?:$/.test(new URL(url).protocol) && url.length <= 500; } catch { /* invalid */ }
      if (!ok) e.url = 'Use a full http(s) link.';
    }
    if (note.length > 200) e.note = 'Keep the note under 200 characters.';
    items.push({ title, url: url || null, price, note: note || null });
    return Object.keys(e).length ? e : null;
  });
  return { items, errors, list: null };
}
export const hasErrors = (v) => Boolean(v.list) || v.errors.some(Boolean);
export const isComplete = (n) => n >= WISH_MIN && n <= WISH_MAX;

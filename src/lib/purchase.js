export const MAX_PROOF_BYTES = 2.5 * 1024 * 1024;
export const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Checks the magic bytes so a renamed file can't masquerade as an image.
export function sniffImage(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// Parses a data URL into { buf, type } or { error }.
export function parseProof(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return { error: 'invalid_proof' };
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_PROOF_BYTES) return { error: 'proof_too_large' };
  const type = sniffImage(buf);
  if (!type || type !== m[1]) return { error: 'invalid_proof' };
  return { buf, type };
}

export function validatePurchase({ item, price }, budget) {
  const e = {};
  const name = String(item ?? '').trim();
  const p = Number(price);
  if (name.length < 2 || name.length > 100) e.item = 'Say what you bought (2 to 100 characters).';
  if (!Number.isInteger(p) || p <= 0) e.price = 'Enter the price in whole rupees.';
  else if (p > budget) e.price = `Must be ₹${budget} or less.`;
  return { value: { item: name, price: p }, errors: Object.keys(e).length ? e : null };
}

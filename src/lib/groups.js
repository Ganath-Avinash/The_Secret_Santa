// Group rules shared by the UI and the API.
import { BUDGET_TIERS } from './budget.js';

export const PUBLIC_MIN = 10;
export const PUBLIC_MAX = 20;
export const PUBLIC_FILL_HOURS = 48;
export const PRIVATE_MIN = 3;
export const PRIVATE_MAX = 30;
export const MAX_INVITES_PER_REQUEST = 20;
export { BUDGET_TIERS };

export const canOrganize = (role) => role === 'O' || role === 'OP';
export const canParticipate = (role) => role === 'OP' || role === 'P';

export function validateGroupInput({ name, budget, description } = {}) {
  const errors = {};
  const n = String(name ?? '').trim();
  if (n.length < 2 || n.length > 60) errors.name = 'Give the group a name (2 to 60 characters).';
  const b = Number(budget);
  if (!Number.isInteger(b) || b < 50 || b > 50000) errors.budget = 'Budget must be a whole number between ₹50 and ₹50,000.';
  const d = String(description ?? '').trim();
  if (d.length > 300) errors.description = 'Keep the description under 300 characters.';
  return Object.keys(errors).length ? { errors } : { value: { name: n, budget: b, description: d || null } };
}

const EMAIL_RE = /^[^\s@,;]{1,64}@[^\s@,;]+\.[^\s@,;]{2,}$/;

// Splits pasted text on commas, semicolons, spaces and newlines. Returns unique lower-case valid emails and the rejects.
export function parseEmails(text) {
  const seen = new Set();
  const valid = [];
  const invalid = [];
  for (const raw of String(text ?? '').split(/[\s,;]+/)) {
    const e = raw.trim().toLowerCase();
    if (!e) continue;
    if (!EMAIL_RE.test(e) || e.length > 254) invalid.push(raw.trim());
    else if (!seen.has(e)) { seen.add(e); valid.push(e); }
  }
  return { valid, invalid };
}

export const inviteLink = (origin, code) => `${origin}/join/${code}`;

// Accepts a full invite link or a bare code.
export function codeFromInput(input) {
  const s = String(input ?? '').trim();
  const m = s.match(/\/join\/([A-Za-z0-9]{6,32})\/?(?:[?#].*)?$/) || s.match(/^([A-Za-z0-9]{6,32})$/);
  return m ? m[1] : null;
}

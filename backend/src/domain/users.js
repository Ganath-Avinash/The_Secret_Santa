import { T, k } from '../store/keys.js';
import { validateProfilePatch } from '../../../api/_lib/profile.js';
import { nowIso } from './common.js';

export const publicUser = (p) => p && ({ id: p.userId, name: p.name, email: p.email, role: p.role ?? null, phone: p.phone ?? null,
  addressLine: p.addressLine ?? null, city: p.city ?? null, state: p.state ?? null, pincode: p.pincode ?? null, createdAt: p.createdAt });

// The signed-in person comes from the verified Cognito token. First call creates their profile.
export async function ensureUser(store, claims) {
  const userId = claims?.sub;
  if (!userId) return null;
  const existing = await store.get(T.SANTA, k.profile(userId));
  if (existing) return existing;
  const email = String(claims.email || '').toLowerCase();
  const item = { ...k.profile(userId), entity: 'user', userId, email, name: String(claims.name || email.split('@')[0] || 'Friend').slice(0, 80), role: null, createdAt: nowIso() };
  await store.put(T.SANTA, item);
  return item;
}

export async function updateProfile(store, user, body) {
  const { value, errors } = validateProfilePatch(body || {});
  if (errors) return { error: 'invalid_profile', fields: errors };
  const camel = { address_line: 'addressLine' };
  const patch = Object.fromEntries(Object.entries(value).map(([key, v]) => [camel[key] || key, v]));
  const next = { ...user, ...patch };
  await store.put(T.SANTA, next);
  return { user: next };
}

import { T, k, group } from '../store/keys.js';
import { getMeta, getMembers } from './groups.js';
import { hasErrors, isComplete, validateWishlist } from '../../../src/lib/wishlist.js';

async function load(store, userId, groupId) {
  const meta = await getMeta(store, groupId);
  const me = meta ? (await getMembers(store, groupId)).find((m) => m.userId === userId && m.status === 'joined' && m.isParticipant) : null;
  return meta && me ? { meta, me } : null;
}

export async function readWishlist(store, meta, userId) {
  const items = (await store.query(T.SANTA, group(meta.id), { skPrefix: `WISH#${userId}#` }))
    .map((w) => ({ id: w.SK, title: w.title, url: w.url ?? null, price: w.price, note: w.note ?? null, preview: w.preview ?? null }));
  const pref = await store.get(T.SANTA, k.pref(meta.id, userId));
  return { about: pref?.about ?? '', group: { id: meta.id, name: meta.name, budget: meta.budget, status: meta.status }, items, complete: isComplete(items.length) };
}

export async function getWishlist(store, u, groupId) {
  const ctx = await load(store, u.userId, groupId);
  return ctx ? readWishlist(store, ctx.meta, u.userId) : { error: 'not_found' };
}

// `previewer` (optional) turns a link into a small social card { title, site, image } or null. It is the shared
// src/lib/linkPreview.js in production, switched on with LINK_PREVIEWS=on, and left out of tests and local runs.
export async function putWishlist(store, u, groupId, body, { previewer = null } = {}) {
  const ctx = await load(store, u.userId, groupId);
  if (!ctx) return { error: 'not_found' };
  const { meta, me } = ctx;
  const late = meta.status === 'running' && meta.startsAt && me.joinedAt > meta.startsAt;
  if (meta.status !== 'open' && !late) return { error: 'group_closed' };
  const about = String(body?.about ?? '').trim();
  if (about.length > 500) return { error: 'invalid_wishlist', list: 'Keep “about me” under 500 characters.', errors: [] };
  const v = validateWishlist(body?.items, meta.budget);
  if (hasErrors(v)) return { error: 'invalid_wishlist', list: v.list, errors: v.errors };
  const old = await store.query(T.SANTA, group(groupId), { skPrefix: `WISH#${u.userId}#` });
  const had = new Map(old.filter((w) => w.url && w.preview).map((w) => [w.url, w.preview]));
  const cards = new Map(had);
  if (previewer) { // only links we have no card for; a failure just means no card
    const fresh = [...new Set(v.items.map((it) => it.url).filter((x) => x && !had.has(x)))];
    await Promise.all(fresh.map(async (x) => { try { const p = await previewer(x); if (p) cards.set(x, p); } catch { /* no card */ } }));
  }
  const ops = [
    ...old.map((w) => ({ delete: { table: T.SANTA, key: { PK: w.PK, SK: w.SK } } })),
    ...v.items.map((it, i) => ({ put: { table: T.SANTA, item: { ...k.wish(groupId, u.userId, i), entity: 'wish', userId: u.userId, title: it.title, url: it.url, price: it.price, note: it.note, ...(it.url && cards.has(it.url) ? { preview: cards.get(it.url) } : {}) } } })),
    about ? { put: { table: T.SANTA, item: { ...k.pref(groupId, u.userId), entity: 'pref', userId: u.userId, about } } } : { delete: { table: T.SANTA, key: k.pref(groupId, u.userId) } },
  ];
  await store.transact(ops); // at most 10 old + 10 new + 1: well inside DynamoDB's 100-item limit
  return readWishlist(store, meta, u.userId);
}

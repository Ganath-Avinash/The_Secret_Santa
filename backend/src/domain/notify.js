import { T, user as userKey } from '../store/keys.js';
import { emailFor } from '../mail.js';

// Kinds that also go out as email. Everything else is in-app only. No message ever names who gives to whom.
const EMAIL_KINDS = new Set(['drawn', 'revealed', 'remind_buy', 'remind_wishlist', 'rerun', 'cancelled', 'group']);
const NINETY_DAYS = 90 * 24 * 3600;

export function createNotifier(store, mailer, { appUrl = process.env.SITE_ORIGIN || '' } = {}) {
  const origin = String(appUrl).replace(/\/$/, '');
  // notify(userId, groupId, kind, title, body, { email, link })
  async function notify(userId, groupId, kind, title, body, { email = EMAIL_KINDS.has(kind), link = null } = {}) {
    const at = new Date().toISOString();
    const id = crypto.randomUUID();
    await store.put(T.SANTA, { PK: userKey(userId), SK: `NOTIF#${at}#${id}`, entity: 'notification', id, userId, groupId, kind, title, body, createdAt: at, read: false,
      ttl: Math.floor(Date.now() / 1000) + NINETY_DAYS });
    if (!email) return;
    try {
      const profile = await store.get(T.SANTA, { PK: userKey(userId), SK: 'PROFILE' });
      if (profile?.email) await mailer.sendMail({ to: profile.email, ...emailFor(title, body, link || (groupId ? `${origin}/group/${groupId}` : origin)) });
    } catch (err) { console.error('notification email failed', err.message); } // best effort, like the Vercel version
  }
  return { notify };
}

// GET: newest 30 + unread count. POST { id? }: mark one (or all) read first.
export async function listNotifications(store, userId, { markRead = false, id = null } = {}) {
  const all = (await store.query(T.SANTA, userKey(userId), { skPrefix: 'NOTIF#' })).sort((a, b) => (a.SK < b.SK ? 1 : -1));
  if (markRead) {
    for (const n of all) if (!n.read && (!id || n.id === id)) { n.read = true; await store.put(T.SANTA, n); }
  }
  return { items: all.slice(0, 30).map((n) => ({ id: n.id, groupId: n.groupId, kind: n.kind, title: n.title, body: n.body, createdAt: n.createdAt, read: n.read })),
    unread: all.filter((n) => !n.read).length };
}

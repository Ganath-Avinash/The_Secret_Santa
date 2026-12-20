// Everyday routes ("api" Lambda). Cannot write pairings: the draw and repair routes live in handlers/draw.js.
import { parse, reply, respond, isUuid } from '../http.js';
import { ensureUser, publicUser, updateProfile } from '../domain/users.js';
import { addRule, createGroup, getGroupView, joinByCode, joinInfo, leaveOrRemoveOpen, listMyGroups, removeRule, saveSettings } from '../domain/groups.js';
import { getWishlist, putWishlist } from '../domain/wishlist.js';
import { myReceiver } from '../domain/draw.js';
import { inviteByEmail } from '../domain/invites.js';
import { createNotifier, listNotifications } from '../domain/notify.js';
import { createMailer } from '../mail.js';
import { buildPreview } from '../../../src/lib/linkPreview.js';

const validCode = (c) => /^[A-Za-z0-9]{6,32}$/.test(String(c || ''));

// Link cards on wishlist items are opt-in (LINK_PREVIEWS=on), so deploying this code changes nothing until it is switched on.
const defaultPreviewer = () => (process.env.LINK_PREVIEWS === 'on' ? buildPreview : null);

export function createApi(store, { mailer = createMailer(), notifier = createNotifier(store, mailer), previewer = defaultPreviewer() } = {}) {
  return async function handler(event) {
    const req = parse(event);
    try {
      if (req.path === '/api/health' && req.method === 'GET') return respond(200, { ok: true, time: new Date().toISOString() });
      const user = await ensureUser(store, req.claims);
      if (!user) return respond(401, { error: 'unauthenticated' }); // API Gateway normally stops this earlier
      const { method, path, query, body } = req;
      const gid = method === 'GET' || method === 'DELETE' ? query.groupId : body.groupId;

      if (path === '/api/me') return method === 'PATCH' ? patchReply(await updateProfile(store, user, body)) : respond(200, { user: publicUser(user) });
      if (path === '/api/groups' && method === 'GET') return respond(200, { groups: await listMyGroups(store, user.userId) });
      if (path === '/api/groups' && method === 'POST') return reply(await createGroup(store, user, body), 201);
      if (path === '/api/group' && method === 'GET') return isUuid(query.id) ? reply(await getGroupView(store, user, query.id)) : respond(400, { error: 'invalid_id' });
      if (path === '/api/join') {
        const code = String((method === 'GET' ? query.code : body.code) || '').toUpperCase();
        if (!validCode(code)) return respond(404, { error: 'not_found' });
        if (method === 'GET') return reply(await joinInfo(store, user, code));
        const joined = await joinByCode(store, user, code);
        if (joined.groupName && !joined.already) { // confirmation for the person, heads-up for the organizer; nothing about pairings
          await notifier.notify(user.userId, joined.groupId, 'joined', `You joined ${joined.groupName}`, 'Next step: add 3 to 10 wishlist items so the organizer can run the draw.').catch(() => {});
          if (joined.organizerId !== user.userId) await notifier.notify(joined.organizerId, joined.groupId, 'member_joined', `${user.name} joined ${joined.groupName}`, 'Open the group to see who has joined and who still needs a wishlist.').catch(() => {});
        }
        return reply({ groupId: joined.groupId, already: joined.already, late: joined.late, ...(joined.error ? { error: joined.error } : {}) });
      }
      if (path === '/api/wishlist' && (method === 'GET' || method === 'PUT')) {
        if (!isUuid(gid)) return respond(400, { error: 'invalid_id' });
        return reply(method === 'GET' ? await getWishlist(store, user, gid) : await putWishlist(store, user, gid, body, { previewer }));
      }
      if (path === '/api/receiver' && method === 'GET') return isUuid(query.groupId) ? reply(await myReceiver(store, user, query.groupId)) : respond(400, { error: 'invalid_id' });
      if (path === '/api/settings' && method === 'POST') return isUuid(gid) ? reply(await saveSettings(store, user, gid, body)) : respond(400, { error: 'invalid_id' });
      if (path === '/api/exclusions' && (method === 'POST' || method === 'DELETE')) {
        const q = method === 'POST' ? body : query;
        if (![q.groupId, q.memberA, q.memberB].every(isUuid) || q.memberA === q.memberB) return respond(400, { error: 'invalid_id' });
        return reply(method === 'POST' ? await addRule(store, user, q.groupId, q.memberA, q.memberB) : await removeRule(store, user, q.groupId, q.memberA, q.memberB));
      }
      if (path === '/api/notifications' && (method === 'GET' || method === 'POST')) return respond(200, await listNotifications(store, user.userId, { markRead: method === 'POST', id: body.id || null }));
      if (path === '/api/group-members' && method === 'POST') return isUuid(body.groupId) ? reply(await inviteByEmail(store, mailer, user, body.groupId, body.emails)) : respond(400, { error: 'invalid_id' });
      if (path === '/api/group-members' && method === 'DELETE') {
        if (!isUuid(query.groupId) || !isUuid(query.memberId)) return respond(400, { error: 'invalid_id' });
        return reply(await leaveOrRemoveOpen(store, user, query.groupId, query.memberId));
      }
      return respond(404, { error: 'not_found' });
    } catch (err) {
      console.error(err); // never log pairings: this function cannot even read them except your own receiver
      return respond(500, { error: 'server_error' });
    }
  };
}
const patchReply = (r) => (r.error ? respond(400, r) : respond(200, { user: publicUser(r.user) }));

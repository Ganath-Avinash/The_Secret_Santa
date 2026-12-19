// The secret function: draw, dropout repair. The only Lambda whose role may write the pairings table.
import { parse, reply, respond, isUuid } from '../http.js';
import { ensureUser } from '../domain/users.js';
import { drawGroup, repairDropout } from '../domain/draw.js';
import { getMeta } from '../domain/groups.js';
import { createMailer } from '../mail.js';
import { createNotifier } from '../domain/notify.js';

// notify(userId, groupId, kind, title, body) is injected (SES and in-app items arrive in the next slice); tests pass a recorder.
export function createDrawApi(store, { notify = createNotifier(store, createMailer()).notify } = {}) {
  return async function handler(event) {
    const req = parse(event);
    try {
      const user = await ensureUser(store, req.claims);
      if (!user) return respond(401, { error: 'unauthenticated' });
      const groupId = req.params.groupId;
      const m = /^\/api\/groups\/([^/]+)\/(draw|repair)$/.exec(req.path);
      const id = groupId || m?.[1];
      const action = m?.[2];
      if (req.method !== 'POST' || !action) return respond(404, { error: 'not_found' });
      if (!isUuid(id)) return respond(400, { error: 'invalid_id' });

      if (action === 'draw') {
        const r = await drawGroup(store, { actorId: user.userId, groupId: id });
        if (r.ok) {
          const meta = await getMeta(store, id);
          for (const uid of r.participantIds) await notify(uid, id, 'drawn', `Names are drawn in ${meta.name}`, 'Open the group to see who you are gifting.').catch(() => {});
          return respond(200, { ok: true });
        }
        return reply(r);
      }
      // repair: body { userId } is the person leaving; leaving yourself is allowed, removing others is the organizer's right
      const leaving = req.body.userId || user.userId;
      const r = await repairDropout(store, { actorId: user.userId, groupId: id, userId: leaving });
      if (r.error === 'repair_impossible') {
        const meta = await getMeta(store, id);
        if (meta?.organizerId) await notify(meta.organizerId, id, 'repair_failed', `A removal in ${meta.name} could not be done`,
          'Nobody could be re-paired without breaking your rules, so the current draw was left as it was. Cancel the group if the person really cannot continue.').catch(() => {});
      }
      if (r.ok) {
        for (const uid of r.changedGivers) await notify(uid, id, 'repaired', 'Your receiver changed', 'Someone left, so you now have a new person to gift.').catch(() => {});
        for (const uid of r.changedReceivers) await notify(uid, id, 'repaired', 'Your Secret Santa changed', 'Your earlier Santa had to leave, so a new Santa will look after you. Nothing for you to do.').catch(() => {});
        return respond(200, { ok: true });
      }
      return reply(r);
    } catch (err) {
      console.error(err); // errors only; pairings are never put in a log line
      return respond(500, { error: 'server_error' });
    }
  };
}

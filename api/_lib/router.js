import health from '../_routes/health.js';
import me from '../_routes/me.js';
import groups from '../_routes/groups.js';
import group from '../_routes/group.js';
import groupMembers from '../_routes/group-members.js';
import join from '../_routes/join.js';
import pools from '../_routes/pools.js';
import wishlist from '../_routes/wishlist.js';
import draw from '../_routes/draw.js';
import cronTick from '../_routes/cron-tick.js';
import purchase from '../_routes/purchase.js';
import proof from '../_routes/proof.js';
import peek from '../_routes/peek.js';
import notifications from '../_routes/notifications.js';
import messages from '../_routes/messages.js';
import tasks from '../_routes/tasks.js';
import delivery from '../_routes/delivery.js';
import reveal from '../_routes/reveal.js';
import cancel from '../_routes/cancel.js';
import receiver from '../_routes/receiver.js';
import account from '../_routes/account.js';
import exclusions from '../_routes/exclusions.js';
import settings from '../_routes/settings.js';
import rerun from '../_routes/rerun.js';
import wishlists from '../_routes/wishlists.js';
import hint from '../_routes/hint.js';
import authRequest from '../_routes/auth/request.js';
import authVerify from '../_routes/auth/verify.js';
import authLogout from '../_routes/auth/logout.js';

// Add every new endpoint here. Paths are relative to /api.
export const routes = {
  health, me, groups, group, 'group-members': groupMembers, join, pools, wishlist, draw, receiver, cancel, delivery, reveal, account, exclusions, settings, rerun, wishlists, hint, messages, tasks, peek, notifications, purchase, proof, 'cron-tick': cronTick,
  'auth/request': authRequest, 'auth/verify': authVerify, 'auth/logout': authLogout,
};

export async function handleApi(req, res) {
  const u = new URL(req.url, 'http://x');
  let path = u.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  // If the platform hands us the rewritten URL (/api/index), the real path is in the `route` query parameter.
  if (path === '' || path === 'index') path = String(u.searchParams.get('route') || '').replace(/^\/|\/$/g, '');
  const fn = Object.hasOwn(routes, path) ? routes[path] : null;
  if (!fn) { res.statusCode = 404; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"not_found"}'); }
  return fn(req, res);
}

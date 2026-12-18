import { randomInt } from 'node:crypto';
import { makeAssignments } from '../../src/lib/draw.js';
import { isComplete } from '../../src/lib/wishlist.js';
import { notifyDrawn } from './notify.js';
import { poolReady } from '../../src/lib/timeline.js';

// Readiness of a group's participants (joined, taking part): who still lacks a complete wishlist.
export async function readiness(sql, groupId) {
  return sql`select u.id as "userId", u.name, (select count(*)::int from wishlist_items w where w.group_id = m.group_id and w.user_id = m.user_id) as items
    from members m join users u on u.id = m.user_id where m.group_id = ${groupId} and m.status = 'joined' and m.is_participant order by m.joined_at`;
}

// Draws names for a group. Run inside a transaction. Returns { ok } or { error, ... }.
// opts.dropIncomplete: (public pools) people without a complete wishlist are removed instead of blocking the draw.
export async function drawGroup(tx, groupId, opts = {}) {
  const [g] = await tx`select id, status, min_size from groups where id = ${groupId} for update`;
  if (!g) return { error: 'not_found' };
  if (g.status !== 'open') return { error: 'group_closed' };
  let people = await readiness(tx, groupId);
  if (opts.dropIncomplete) {
    const out = people.filter((p) => !isComplete(p.items));
    for (const p of out) await tx`update members set status = 'removed' where group_id = ${groupId} and user_id = ${p.userId}`;
    people = people.filter((p) => isComplete(p.items));
  }
  if (people.length < g.min_size) return { error: 'not_enough_members', needed: g.min_size };
  const lacking = people.filter((p) => !isComplete(p.items));
  if (lacking.length) return { error: 'wishlists_incomplete', names: lacking.map((p) => p.name) };
  const pairs = makeAssignments(people.map((p) => p.userId), () => randomInt(0, 2 ** 31) / 2 ** 31);
  for (const [giver, receiver] of pairs) {
    await tx`insert into assignments (group_id, giver_id, receiver_id) values (${groupId}, ${giver}, ${receiver})`;
  }
  await tx`update groups set status = 'running', drawn_at = now(), starts_at = now() where id = ${groupId}`;
  return { ok: true };
}

// Public pools: draws every pool that is ready. Safe to call often (each pool is locked while it is checked).
export async function drawReadyPools(sql) {
  const pools = await sql`select id, min_size, max_size, fill_deadline from groups where kind = 'public' and status = 'open'`;
  const done = [];
  for (const p of pools) {
    const r = await sql.begin(async (tx) => {
      const [g] = await tx`select id, status, min_size, max_size, fill_deadline from groups where id = ${p.id} for update`;
      if (!g || g.status !== 'open') return null;
      const people = await readiness(tx, g.id);
      const eligible = people.filter((x) => isComplete(x.items)).length;
      if (!poolReady({ joined: people.length, eligible, min: g.min_size, max: g.max_size, fillDeadline: g.fill_deadline })) {
        // Window over but too few ready people: give the pool another day rather than drawing too small.
        if (Date.now() >= new Date(g.fill_deadline).getTime()) await tx`update groups set fill_deadline = now() + interval '24 hours' where id = ${g.id}`;
        return null;
      }
      const out = await drawGroup(tx, g.id, { dropIncomplete: true });
      return out.ok ? g.id : null;
    });
    if (r) { done.push(r); await notifyDrawn(sql, r).catch((e) => console.error('notify failed', e.message)); }
  }
  return done;
}

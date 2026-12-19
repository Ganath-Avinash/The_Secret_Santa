import { randomInt } from 'node:crypto';
import { makeAssignments, pairKey, verifyDraw } from '../../src/lib/draw.js';
import { isComplete } from '../../src/lib/wishlist.js';
import { notifyDrawn } from './notify.js';
import { poolReady } from '../../src/lib/timeline.js';

// Readiness of a group's participants (joined, taking part): who still lacks a complete wishlist.
export async function readiness(sql, groupId) {
  return sql`select u.id as "userId", u.name, (select count(*)::int from wishlist_items w where w.group_id = m.group_id and w.user_id = m.user_id) as items
    from members m join users u on u.id = m.user_id where m.group_id = ${groupId} and m.status = 'joined' and m.is_participant order by m.joined_at`;
}

// The organizer's "must not draw each other" rules as a set of "giver>receiver" keys (both directions), by user id.
export async function hardRules(tx, groupId) {
  const rules = await tx`select ma.user_id as a, mb.user_id as b from exclusions e join members ma on ma.id = e.member_a join members mb on mb.id = e.member_b where e.group_id = ${groupId}`;
  return new Set(rules.flatMap((r) => [pairKey(r.a, r.b), pairKey(r.b, r.a)]));
}

// Draws names for a group. Run inside a transaction. Returns { ok } or { error, ... }.
// opts.dropIncomplete: (public pools) people without a complete wishlist are removed instead of blocking the draw.
export async function drawGroup(tx, groupId, opts = {}) {
  const [g] = await tx`select id, status, min_size, previous_group_id from groups where id = ${groupId} for update`;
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
  const ids = people.map((p) => p.userId);
  const rand = () => randomInt(0, 2 ** 31) / 2 ** 31;
  // Hard rules: pairs the organizer excluded (both directions). Soft rule: nobody gets last round's person again, dropped only if it makes the draw impossible.
  const hard = await hardRules(tx, groupId);
  const last = g.previous_group_id ? await tx`select giver_id, receiver_id from assignments where group_id = ${g.previous_group_id}` : [];
  const soft = new Set([...hard, ...last.map((r) => pairKey(r.giver_id, r.receiver_id))]);
  const pairs = makeAssignments(ids, rand, soft) || makeAssignments(ids, rand, hard);
  if (!pairs) return { error: 'no_valid_draw' };
  // Final check before anything is saved: the whole draw must satisfy every rule (the previous-round preference is only a preference).
  if (verifyDraw(pairs, ids, hard).length) return { error: 'no_valid_draw' };
  await tx`insert into assignments ${tx(pairs.map(([giver, receiver]) => ({ group_id: groupId, giver_id: giver, receiver_id: receiver })))}`;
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

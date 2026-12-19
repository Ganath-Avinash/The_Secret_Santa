// The secret logic. Only the "draw" Lambda (which has write access to the pairings table) runs these.
import { T, k, group } from '../store/keys.js';
import { makeAssignments, pairKey, repairRing, verifyDraw } from '../../../src/lib/draw.js';
import { isComplete } from '../../../src/lib/wishlist.js';
import { getMembers, getMeta } from './groups.js';
import { hardRules } from './rules.js';
import { auditPut } from './audit.js';
import { nowIso, secureRand } from './common.js';

const readPairs = async (store, groupId) => (await store.query(T.PAIRINGS, group(groupId), { skPrefix: 'GIVER#' })).map((p) => [p.giverId, p.receiverId]);
const pairingPut = (groupId, giverId, receiverId) => ({ put: { table: T.PAIRINGS, item: { ...k.pairing(groupId, giverId), entity: 'pairing', giverId, receiverId } } });

// Organizer runs the draw. Everything is written in ONE transaction that also checks the group is still at the version we read,
// so two organizers pressing Draw at once cannot both win, and nobody ever sees half a draw.
export async function drawGroup(store, { actorId, groupId, rand = secureRand }) {
  const meta = await getMeta(store, groupId);
  if (!meta || meta.organizerId !== actorId || meta.kind !== 'private') return { error: 'not_found' };
  if (meta.status !== 'open') return { error: 'group_closed' };
  const players = (await getMembers(store, groupId)).filter((m) => m.status === 'joined' && m.isParticipant && m.userId);
  if (players.length < meta.minSize) return { error: 'not_enough_members', needed: meta.minSize };
  const wishes = await store.query(T.SANTA, group(groupId), { skPrefix: 'WISH#' });
  const lacking = players.filter((p) => !isComplete(wishes.filter((w) => w.userId === p.userId).length));
  if (lacking.length) return { error: 'wishlists_incomplete', names: lacking.map((p) => p.name) };

  const ids = players.map((p) => p.userId);
  const hard = await hardRules(store, groupId);
  // Soft rule: nobody gets last round's person again, dropped only if it would make the draw impossible.
  const last = meta.previousGroupId ? await readPairs(store, meta.previousGroupId) : [];
  const soft = new Set([...hard, ...last.map(([g, r]) => pairKey(g, r))]);
  const pairs = makeAssignments(ids, rand, soft) || makeAssignments(ids, rand, hard);
  if (!pairs || verifyDraw(pairs, ids, hard).length) return { error: 'no_valid_draw' };

  const at = nowIso();
  const ok = await store.transact([
    ...pairs.map(([g, r]) => pairingPut(groupId, g, r)),
    { put: { table: T.SANTA, item: { ...meta, status: 'running', drawnAt: at, startsAt: at, version: (meta.version ?? 0) + 1 }, ifVersion: meta.version ?? 0 } },
    auditPut(groupId, 'draw', actorId, { participants: ids.length }),
  ]);
  if (!ok) return { error: 'conflict' }; // somebody else changed the group first: nothing was written
  return { ok: true, participantIds: ids };
}

// A player leaves (or the organizer removes them) after the draw. Rules are re-applied and the new loop is verified before it is saved.
// If no valid loop exists nothing changes and the caller tells the organizer.
export async function repairDropout(store, { actorId, groupId, userId, rand = secureRand }) {
  const meta = await getMeta(store, groupId);
  if (!meta || (meta.organizerId !== actorId && userId !== actorId)) return { error: 'not_found' };
  if (meta.status !== 'running') return { error: 'group_closed' };
  const members = await getMembers(store, groupId);
  const leaver = members.find((m) => m.userId === userId && m.status === 'joined' && m.isParticipant);
  if (!leaver) return { error: 'not_found' };
  const old = await readPairs(store, groupId);
  if (!old.some(([g]) => g === userId) || !old.some(([, r]) => r === userId)) return { error: 'not_found' };
  const version = meta.version ?? 0;
  const metaPut = (status) => ({ put: { table: T.SANTA, item: { ...meta, status, version: version + 1 }, ifVersion: version } });
  const memberPut = { put: { table: T.SANTA, item: { ...leaver, status: 'removed' } } };

  if (old.length - 1 < 2) { // too few left to swap gifts
    const ok = await store.transact([memberPut, metaPut('cancelled'), auditPut(groupId, 'cancel_too_few', actorId, { remaining: old.length - 1 })]);
    return ok ? { cancelled: true } : { error: 'conflict' };
  }
  const hard = await hardRules(store, groupId);
  const fixed = repairRing(old, userId, hard, rand);
  const remaining = old.map(([g]) => g).filter((x) => x !== userId);
  if (!fixed || verifyDraw(fixed.pairs, remaining, hard).length) return { error: 'repair_impossible' };

  const oldRecv = new Map(old);
  const changed = fixed.pairs.filter(([g, r]) => oldRecv.get(g) !== r);
  const ok = await store.transact([
    { delete: { table: T.PAIRINGS, key: k.pairing(groupId, userId) } },
    ...changed.map(([g, r]) => pairingPut(groupId, g, r)),
    memberPut,
    metaPut('running'),
    auditPut(groupId, 'repair', actorId, { tier: fixed.tier, changedMatches: changed.length }),
  ]);
  if (!ok) return { error: 'conflict' };
  const changedGivers = changed.map(([g]) => g);
  const changedReceivers = changed.map(([, r]) => r);
  return { ok: true, tier: fixed.tier, changedGivers, changedReceivers,
    clearGivers: [...new Set([...changedGivers, userId])], clearReceivers: [...new Set([...changedReceivers, userId])] };
}

// Your own receiver, and nothing else. The API function may only GetItem on the pairings table, keyed by YOUR id from the token.
export async function myReceiver(store, u, groupId) {
  const meta = await getMeta(store, groupId);
  const pairing = meta ? await store.get(T.PAIRINGS, k.pairing(groupId, u.userId)) : null;
  if (!pairing) return { error: 'not_found' };
  const r = await store.get(T.SANTA, { PK: `USER#${pairing.receiverId}`, SK: 'PROFILE' });
  const ship = meta.status === 'running' ? { addressLine: r?.addressLine ?? null, city: r?.city ?? null, state: r?.state ?? null, pincode: r?.pincode ?? null, phone: r?.phone ?? null } : null;
  return { receiver: { name: r?.name ?? 'Your receiver', ship } };
}

import { T, k, group, user as userKey, inviteIndex } from '../store/keys.js';
import { newInviteCode, nowIso, pairOrder } from './common.js';
import { canOrganize, canParticipate, validateGroupInput, PRIVATE_MAX, PRIVATE_MIN } from '../../../src/lib/groups.js';
import { profileComplete } from '../../../src/lib/roles.js';
import { isComplete } from '../../../src/lib/wishlist.js';
import { makeAssignments } from '../../../src/lib/draw.js';
import { hardRules } from './rules.js';
import { secureRand } from './common.js';

const memberItem = (groupId, u, extra) => ({ ...k.member(groupId, u.userId), GSI1PK: userKey(u.userId), GSI1SK: group(groupId), entity: 'member', groupId,
  userId: u.userId, email: u.email, name: u.name, status: 'joined', isOrganizer: false, isParticipant: true, joinedAt: nowIso(), ...extra });

export const getMeta = (store, groupId) => store.get(T.SANTA, k.meta(groupId));
export const getMembers = (store, groupId) => store.query(T.SANTA, group(groupId), { skPrefix: 'MEMBER#' });
const countParticipants = (members) => members.filter((m) => m.status === 'joined' && m.isParticipant).length;

export async function createGroup(store, u, input) {
  if (!canOrganize(u.role)) return { error: 'role_cannot_organize' };
  const { value, errors } = validateGroupInput(input);
  if (errors) return { error: 'invalid_group', fields: errors };
  const mine = await listMyGroups(store, u.userId);
  if (mine.filter((g) => g.isOrganizer && g.status === 'open').length >= 10) return { error: 'too_many_open_groups' };
  const id = crypto.randomUUID();
  const code = newInviteCode();
  const meta = { ...k.meta(id), GSI2PK: inviteIndex(code), entity: 'group', id, name: value.name, description: value.description, kind: 'private', budget: value.budget,
    status: 'open', organizerId: u.userId, inviteCode: code, minSize: PRIVATE_MIN, maxSize: PRIVATE_MAX, wishlistVisibility: 'santa', lateJoin: false,
    previousGroupId: null, createdAt: nowIso(), version: 0 };
  // The organizer is always a member row; only O+P also takes part in the exchange.
  const ok = await store.transact([{ put: { table: T.SANTA, item: meta } }, { put: { table: T.SANTA, item: memberItem(id, u, { isOrganizer: true, isParticipant: u.role === 'OP' }) } }]);
  if (!ok) return { error: 'conflict' };
  return { group: { id, name: meta.name, budget: meta.budget, status: meta.status } };
}

export async function listMyGroups(store, userId) {
  const mine = (await store.queryIndex(T.SANTA, 'GSI1', userKey(userId))).filter((m) => m.status === 'joined');
  const out = [];
  for (const m of mine) {
    const meta = await getMeta(store, m.groupId);
    if (!meta) continue;
    out.push({ id: meta.id, name: meta.name, kind: meta.kind, budget: meta.budget, status: meta.status, maxSize: meta.maxSize, createdAt: meta.createdAt,
      isOrganizer: meta.organizerId === userId, participants: countParticipants(await getMembers(store, meta.id)) });
  }
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function getGroupView(store, u, groupId) {
  const meta = await getMeta(store, groupId);
  const members = meta ? await getMembers(store, groupId) : [];
  const me = members.find((m) => m.userId === u.userId && m.status === 'joined');
  const isOrganizer = meta?.organizerId === u.userId;
  if (!meta || (!isOrganizer && !me)) return { error: 'not_found' }; // one answer for "missing" and "not yours"

  const wishes = meta.status === 'open' ? await store.query(T.SANTA, group(groupId), { skPrefix: 'WISH#' }) : [];
  const count = (uid) => wishes.filter((w) => w.userId === uid).length;
  const players = members.filter((m) => m.status === 'joined' && m.isParticipant);
  const lacking = meta.status === 'open' ? players.filter((p) => !isComplete(count(p.userId))) : [];
  const visible = isOrganizer ? members.filter((m) => m.status !== 'removed') : members.filter((m) => m.status === 'joined');
  const rules = isOrganizer ? await store.query(T.SANTA, group(groupId), { skPrefix: 'RULE#' }) : [];
  const running = meta.status === 'running';
  return {
    readiness: { total: meta.status === 'open' ? players.length : 0, lacking: lacking.length, names: isOrganizer ? lacking.map((p) => p.name) : [], meComplete: Boolean(me && isComplete(count(u.userId))) },
    group: { id: meta.id, name: meta.name, description: meta.description, kind: meta.kind, budget: meta.budget, status: meta.status, startsAt: meta.startsAt ?? null,
      minSize: meta.minSize, maxSize: meta.maxSize, fillDeadline: null, participants: players.length, inviteCode: isOrganizer ? meta.inviteCode : null,
      wishlistVisibility: meta.wishlistVisibility, lateJoin: meta.lateJoin, hasPrevious: Boolean(meta.previousGroupId) },
    ...(isOrganizer ? { exclusions: rules.map((r) => ({ a: r.a, b: r.b })) } : {}),
    purchases: { count: 0, ...(isOrganizer ? { total: 0 } : {}) }, // purchases arrive in the next slice
    // Everyone who plays in a running group both gives and receives; the pairings table is never queried here.
    sides: { santa: running && Boolean(me?.isParticipant), receiver: running && Boolean(me?.isParticipant) },
    members: visible.map((m) => ({ id: m.userId ?? m.SK, name: m.name, email: isOrganizer ? m.email : undefined, status: m.status, isOrganizer: m.isOrganizer, isParticipant: m.isParticipant, isMe: m.userId === u.userId })),
    me: { isOrganizer, isParticipant: Boolean(me?.isParticipant) },
    lateJoiner: Boolean(me && meta.startsAt && me.joinedAt > meta.startsAt),
  };
}

export async function joinInfo(store, u, code) {
  const [meta] = await store.queryIndex(T.SANTA, 'GSI2', inviteIndex(code));
  if (!meta) return { error: 'not_found' };
  const members = await getMembers(store, meta.id);
  const mine = members.find((m) => m.userId === u.userId);
  const org = await store.get(T.SANTA, { PK: `USER#${meta.organizerId}`, SK: 'PROFILE' });
  return { group: { id: meta.id, name: meta.name, description: meta.description, budget: meta.budget, status: meta.status, maxSize: meta.maxSize, lateJoin: meta.lateJoin,
    organizerName: org?.name ?? null, participants: countParticipants(members) }, myStatus: mine?.status ?? null };
}

export async function joinByCode(store, u, code) {
  const [meta] = await store.queryIndex(T.SANTA, 'GSI2', inviteIndex(code));
  if (!meta) return { error: 'not_found' };
  if (!canParticipate(u.role)) return { error: 'role_cannot_participate' };
  if (!profileComplete(u)) return { error: 'profile_incomplete' };
  if (meta.status !== 'open') return { error: 'group_closed' }; // late joiners are added in the next slice
  const members = await getMembers(store, meta.id);
  const existing = members.find((m) => m.userId === u.userId);
  if (existing?.status === 'removed') return { error: 'removed' };
  if (existing?.status === 'joined') {
    if (!existing.isParticipant) await store.put(T.SANTA, { ...existing, isParticipant: true });
    return { groupId: meta.id, already: true, late: false };
  }
  if (countParticipants(members) >= meta.maxSize) return { error: 'group_full' };
  // Re-read the group item's version in the same transaction so a group that closed a moment ago cannot gain a member.
  const ok = await store.transact([{ put: { table: T.SANTA, item: meta, ifVersion: meta.version ?? 0 } }, { put: { table: T.SANTA, item: memberItem(meta.id, u) } }]);
  if (!ok) return { error: 'conflict' };
  return { groupId: meta.id, groupName: meta.name, organizerId: meta.organizerId, already: false, late: false };
}

export async function leaveOrRemoveOpen(store, actor, groupId, memberUserId) {
  const meta = await getMeta(store, groupId);
  if (!meta) return { error: 'not_found' };
  const members = await getMembers(store, groupId);
  const m = members.find((x) => x.userId === memberUserId && x.status !== 'removed');
  if (!m || (meta.organizerId !== actor.userId && memberUserId !== actor.userId)) return { error: 'not_found' };
  if (m.isOrganizer) return { error: 'cannot_remove_organizer' };
  if (meta.status === 'running') return { error: 'use_repair' }; // pairings change only through the draw function
  if (meta.status !== 'open') return { error: 'group_closed' };
  await store.put(T.SANTA, { ...m, status: 'removed' });
  return { ok: true };
}

export async function saveSettings(store, actor, groupId, { wishlistVisibility, lateJoin }) {
  const meta = await getMeta(store, groupId);
  if (!meta || meta.organizerId !== actor.userId) return { error: 'not_found' };
  if (wishlistVisibility !== undefined && !['santa', 'everyone'].includes(wishlistVisibility)) return { error: 'invalid_setting' };
  if (lateJoin !== undefined && typeof lateJoin !== 'boolean') return { error: 'invalid_setting' };
  if (['revealed', 'cancelled'].includes(meta.status)) return { error: 'group_closed' };
  await store.put(T.SANTA, { ...meta, ...(wishlistVisibility !== undefined ? { wishlistVisibility } : {}), ...(lateJoin !== undefined ? { lateJoin } : {}) });
  return { ok: true };
}

export async function addRule(store, actor, groupId, a, b) {
  const meta = await getMeta(store, groupId);
  if (!meta || meta.organizerId !== actor.userId || meta.kind !== 'private') return { error: 'not_found' };
  if (meta.status !== 'open') return { error: 'group_closed' };
  if (!a || !b || a === b) return { error: 'invalid_id' };
  const members = await getMembers(store, groupId);
  const players = members.filter((m) => m.status === 'joined' && m.isParticipant);
  if (![a, b].every((id) => players.some((p) => p.userId === id))) return { error: 'not_found' };
  const existing = await store.query(T.SANTA, group(groupId), { skPrefix: 'RULE#' });
  if (existing.length >= 40) return { error: 'too_many_rules' };
  const [x, y] = pairOrder(a, b);
  await store.put(T.SANTA, { ...k.rule(groupId, x, y), entity: 'rule', a: x, b: y });
  // Early warning: with the people so far, can a valid draw still exist?
  let warning = null;
  if (players.length >= PRIVATE_MIN && !makeAssignments(players.map((p) => p.userId), secureRand, await hardRules(store, groupId))) warning = 'no_valid_draw';
  return { ok: true, warning };
}

export async function removeRule(store, actor, groupId, a, b) {
  const meta = await getMeta(store, groupId);
  if (!meta || meta.organizerId !== actor.userId) return { error: 'not_found' };
  if (meta.status !== 'open') return { error: 'group_closed' };
  const [x, y] = pairOrder(a, b);
  await store.delete(T.SANTA, k.rule(groupId, x, y));
  return { ok: true };
}

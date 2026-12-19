import { notify } from './notify.js';
import { revealIfComplete } from './reveal.js';
import { hardRules } from './draw.js';
import { repairRing, verifyDraw } from '../../src/lib/draw.js';

// Quiet dropout repair for a running group (rules in src/lib/draw.js `repairRing`). The organizer's "must not draw each other" rules
// are re-applied, the new loop is verified before it is saved, and only people whose match really changed lose their thread, tasks,
// purchase mark and thank-you. If no valid loop exists the draw is left exactly as it was and the organizer is told ({ error: 'repair_impossible' }).
// Returns { cancelled } when fewer than 2 players remain.
export async function repairDropout(sql, { groupId, userId }) {
  const out = await sql.begin(async (tx) => {
    const [g] = await tx`select id, status from groups where id = ${groupId} for update`;
    if (!g || g.status !== 'running') return { error: 'group_closed' };
    const rows = await tx`select giver_id, receiver_id from assignments where group_id = ${groupId}`;
    const old = rows.map((r) => [r.giver_id, r.receiver_id]);
    if (!old.some(([gv]) => gv === userId) || !old.some(([, r]) => r === userId)) return { error: 'not_found' };
    if (old.length - 1 < 2) {
      await tx`update members set status = 'removed' where group_id = ${groupId} and user_id = ${userId}`;
      await tx`update groups set status = 'cancelled' where id = ${groupId}`;
      return { cancelled: true };
    }
    const hard = await hardRules(tx, groupId);
    const fixed = repairRing(old, userId, hard);
    const remaining = old.map(([gv]) => gv).filter((x) => x !== userId);
    if (!fixed || verifyDraw(fixed.pairs, remaining, hard).length) return { error: 'repair_impossible' };

    const oldRecv = new Map(old);
    const changed = fixed.pairs.filter(([gv, r]) => oldRecv.get(gv) !== r);
    const changedGivers = changed.map(([gv]) => gv);
    const changedReceivers = changed.map(([, r]) => r);
    const clearGivers = [...new Set([...changedGivers, userId])];
    const clearReceivers = [...new Set([...changedReceivers, userId])];
    await tx`update members set status = 'removed' where group_id = ${groupId} and user_id = ${userId}`;
    await tx`delete from messages where group_id = ${groupId} and giver_id in ${tx(clearGivers)}`;
    await tx`delete from tasks where group_id = ${groupId} and giver_id in ${tx(clearGivers)}`;
    await tx`delete from purchases where group_id = ${groupId} and giver_id in ${tx(clearGivers)}`;
    await tx`delete from deliveries where group_id = ${groupId} and receiver_id in ${tx(clearReceivers)}`;
    await tx`delete from assignments where group_id = ${groupId}`;
    await tx`insert into assignments ${tx(fixed.pairs.map(([giver, receiver]) => ({ group_id: groupId, giver_id: giver, receiver_id: receiver })))}`;
    return { ok: true, changedGivers, changedReceivers, tier: fixed.tier };
  });
  if (out.error === 'repair_impossible') {
    const [g] = await sql`select organizer_id, name from groups where id = ${groupId}`;
    if (g?.organizer_id) await notify(sql, { userId: g.organizer_id, groupId, kind: 'repair_failed', title: `A removal in ${g.name} could not be done`,
      body: 'Nobody could be re-paired without breaking your "must not draw each other" rules, so the current draw was left as it was. Cancel the group if the person really cannot continue.' }).catch(() => {});
  }
  if (out.error) return out;
  if (out.cancelled) { await notifyAll(sql, groupId, 'The group was cancelled', 'Too many people left, so there is nobody to swap gifts with.'); return out; }
  for (const u of out.changedGivers) await notify(sql, { userId: u, groupId, kind: 'repaired', title: 'Your receiver changed',
    body: 'Someone left, so you now have a new person to gift. Peek at their wishlist and mark your purchase again.' }).catch(() => {});
  for (const u of out.changedReceivers) await notify(sql, { userId: u, groupId, kind: 'repaired', title: 'Your Secret Santa changed',
    body: 'Your earlier Santa had to leave, so a new Santa will look after you. Nothing for you to do.' }).catch(() => {});
  // If everyone left over had already said thank you, the reveal may now be due.
  const revealed = await revealIfComplete(sql, groupId);
  return { ok: true, revealed };
}

export async function notifyAll(sql, groupId, title, body) {
  const people = await sql`select distinct user_id from members where group_id = ${groupId} and status = 'joined' and user_id is not null`;
  for (const p of people) await notify(sql, { userId: p.user_id, groupId, kind: 'group', title, body }).catch(() => {});
}

export async function cancelGroup(sql, { groupId, organizerId }) {
  const r = await sql`update groups set status = 'cancelled' where id = ${groupId} and organizer_id = ${organizerId} and status in ('open', 'drawn', 'running') returning name`;
  if (!r.length) return { error: 'not_found' };
  await notifyAll(sql, groupId, `${r[0].name} was cancelled`, 'The organizer cancelled this group. No gifts are expected any more.');
  return { ok: true };
}

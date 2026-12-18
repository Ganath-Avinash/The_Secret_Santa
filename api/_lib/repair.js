import { notify } from './notify.js';
import { confirmDelivery } from './reveal.js';

// Quiet dropout repair for a running group. If Xavier (Santa of B) drops out and A was Xavier's Santa, then A now gives to B.
// Threads, tasks, proof and the thank-you that belonged to the broken links are cleared so nobody sees stale data.
// Returns { cancelled } when fewer than 2 players remain.
export async function repairDropout(sql, { groupId, userId }) {
  const out = await sql.begin(async (tx) => {
    const [g] = await tx`select id, status from groups where id = ${groupId} for update`;
    if (!g || g.status !== 'running') return { error: 'group_closed' };
    const [toX] = await tx`select giver_id as a from assignments where group_id = ${groupId} and receiver_id = ${userId}`;
    const [fromX] = await tx`select receiver_id as b from assignments where group_id = ${groupId} and giver_id = ${userId}`;
    if (!toX || !fromX) return { error: 'not_found' };
    const a = toX.a, b = fromX.b;
    await tx`update members set status = 'removed' where group_id = ${groupId} and user_id = ${userId}`;
    const [{ n }] = await tx`select count(*)::int as n from assignments where group_id = ${groupId}`;
    if (n - 1 < 2) {
      await tx`update groups set status = 'cancelled' where id = ${groupId}`;
      return { cancelled: true, a, b, userId };
    }
    // A <-> X and X <-> B threads are gone; A now gives to B.
    for (const giver of [a, userId]) {
      await tx`delete from messages where group_id = ${groupId} and giver_id = ${giver}`;
      await tx`delete from tasks where group_id = ${groupId} and giver_id = ${giver}`;
      await tx`delete from purchases where group_id = ${groupId} and giver_id = ${giver}`;
    }
    await tx`delete from deliveries where group_id = ${groupId} and receiver_id = ${userId}`;
    await tx`delete from assignments where group_id = ${groupId} and (giver_id = ${userId} or receiver_id = ${userId})`;
    await tx`insert into assignments (group_id, giver_id, receiver_id) values (${groupId}, ${a}, ${b})`;
    return { ok: true, a, b };
  });
  if (out.error) return out;
  if (out.cancelled) { await notifyAll(sql, groupId, 'The group was cancelled', 'Too many people left, so there is nobody to swap gifts with.'); return out; }
  await notify(sql, { userId: out.a, groupId, kind: 'repaired', title: 'Your receiver changed',
    body: 'Someone left, so you now have a new person to gift. Peek at their wishlist and mark your purchase again.' }).catch(() => {});
  await notify(sql, { userId: out.b, groupId, kind: 'repaired', title: 'Your Secret Santa changed',
    body: 'Your earlier Santa had to leave, so a new Santa will look after you. Nothing for you to do.' }).catch(() => {});
  // If everyone left over had already said thank you, the reveal may now be due.
  const [{ left }] = await sql`select count(*)::int as left from assignments a where group_id = ${groupId}
    and not exists (select 1 from deliveries d where d.group_id = a.group_id and d.receiver_id = a.receiver_id)`;
  return { ok: true, pendingThanks: left };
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

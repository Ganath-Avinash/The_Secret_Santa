import { randomInt } from 'node:crypto';

// A late joiner is spliced into the ring: if A gave to B, now A gives to the newcomer and the newcomer gives to B. Nobody else's match changes.
// Only a link where A has not bought yet and B has not received yet is used (otherwise that progress would be lost), and never one the organizer
// excluded. Run inside the transaction that already holds the group lock. Returns { giver, receiver } (the two people whose match changed) or { error }.
export async function spliceLateJoiner(tx, groupId, user) {
  const links = await tx`select a.giver_id, a.receiver_id from assignments a
    where a.group_id = ${groupId}
      and not exists (select 1 from purchases p where p.group_id = a.group_id and p.giver_id = a.giver_id)
      and not exists (select 1 from deliveries d where d.group_id = a.group_id and d.receiver_id = a.receiver_id)`;
  const rules = await tx`select ma.user_id as a, mb.user_id as b from exclusions e join members ma on ma.id = e.member_a join members mb on mb.id = e.member_b
    where e.group_id = ${groupId} and (ma.user_id = ${user.id} or mb.user_id = ${user.id})`;
  const banned = new Set(rules.flatMap((r) => [r.a, r.b]).filter((x) => x !== user.id));
  const ok = links.filter((l) => !banned.has(l.giver_id) && !banned.has(l.receiver_id));
  if (!ok.length) return { error: 'too_late' };
  const pick = ok[randomInt(0, ok.length)];
  const giver = pick.giver_id, receiver = pick.receiver_id;
  await tx`delete from messages where group_id = ${groupId} and giver_id = ${giver}`;
  await tx`delete from tasks where group_id = ${groupId} and giver_id = ${giver}`;
  await tx`delete from assignments where group_id = ${groupId} and giver_id = ${giver}`;
  await tx`insert into assignments (group_id, giver_id, receiver_id) values (${groupId}, ${giver}, ${user.id}), (${groupId}, ${user.id}, ${receiver})`;
  return { giver, receiver };
}

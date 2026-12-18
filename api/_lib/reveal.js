import { notify } from './notify.js';

// Confirms a delivery and, if that was the last one, reveals the group. Exactly-once: the group row is locked and only a
// 'running' group can become 'revealed'. Returns { ok, revealed }.
export async function confirmDelivery(sql, { groupId, receiverId, thanks }) {
  const out = await sql.begin(async (tx) => {
    const [g] = await tx`select id, status from groups where id = ${groupId} for update`;
    if (!g || g.status !== 'running') return { error: 'group_closed' };
    const [a] = await tx`select giver_id from assignments where group_id = ${groupId} and receiver_id = ${receiverId}`;
    if (!a) return { error: 'not_found' };
    const [done] = await tx`select 1 from deliveries where group_id = ${groupId} and receiver_id = ${receiverId}`;
    if (done) return { error: 'already_confirmed' };
    await tx`insert into deliveries (group_id, receiver_id, thanks) values (${groupId}, ${receiverId}, ${thanks})`;
    await tx`insert into messages (group_id, giver_id, sender, body) values (${groupId}, ${a.giver_id}, 'receiver', ${`Thank you! ${thanks}`.slice(0, 500)})`;
    const [{ total, confirmed }] = await tx`select (select count(*) from assignments where group_id = ${groupId})::int as total,
      (select count(*) from deliveries where group_id = ${groupId})::int as confirmed`;
    const revealed = confirmed >= total && (await markRevealed(tx, groupId));
    return { ok: true, giverId: a.giver_id, revealed };
  });
  if (out.error) return out;
  await notify(sql, { userId: out.giverId, groupId, kind: 'delivered', title: 'Your gift arrived',
    body: 'Your receiver confirmed it and said thank you. Check the chat.' }).catch(() => {});
  if (out.revealed) await notifyRevealed(sql, groupId).catch((e) => console.error('reveal notify failed', e.message));
  return { ok: true, revealed: out.revealed };
}

// Flips a running group to revealed; true only for the one caller that actually did it (so the reveal fires once).
export async function markRevealed(tx, groupId) {
  const r = await tx`update groups set status = 'revealed', revealed_at = now() where id = ${groupId} and status = 'running' returning id`;
  return r.length === 1;
}

// Reveals a group whose remaining receivers have all confirmed (used after a dropout, when the last pending one left).
export async function revealIfComplete(sql, groupId) {
  const done = await sql.begin(async (tx) => {
    await tx`select id from groups where id = ${groupId} for update`;
    const [{ left, total }] = await tx`select count(*) filter (where not exists (select 1 from deliveries d where d.group_id = a.group_id and d.receiver_id = a.receiver_id))::int as left, count(*)::int as total from assignments a where group_id = ${groupId}`;
    return total >= 2 && left === 0 && (await markRevealed(tx, groupId));
  });
  if (done) await notifyRevealed(sql, groupId).catch((e) => console.error('reveal notify failed', e.message));
  return done;
}

// Groups that have been running for ${STALE_DAYS} days with thank-yous missing are revealed anyway, so nobody waits forever.
export const STALE_DAYS = 14;
export async function revealStaleGroups(sql) {
  const rows = await sql`select id from groups where status = 'running' and starts_at + ${STALE_DAYS + ' days'}::interval < now()`;
  let n = 0;
  for (const g of rows) {
    const done = await sql.begin(async (tx) => { await tx`select id from groups where id = ${g.id} for update`; return markRevealed(tx, g.id); });
    if (done) { n++; await notifyRevealed(sql, g.id).catch((e) => console.error('reveal notify failed', e.message)); }
  }
  return n;
}

async function notifyRevealed(sql, groupId) {
  const [g] = await sql`select name from groups where id = ${groupId}`;
  const people = await sql`select a.giver_id as user_id, s.name as santa from assignments a join users s on s.id = a.giver_id where a.group_id = ${groupId}`;
  const recv = await sql`select a.receiver_id as user_id, s.name as santa from assignments a join users s on s.id = a.giver_id where a.group_id = ${groupId}`;
  for (const p of recv) {
    await notify(sql, { userId: p.user_id, groupId, kind: 'revealed', email: true,
      title: `The reveal in ${g.name}`, body: `Everyone said thank you. Your Secret Santa was ${p.santa}!` });
  }
  return people.length;
}

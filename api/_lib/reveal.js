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
    let revealed = false;
    if (confirmed >= total) {
      const r = await tx`update groups set status = 'revealed', revealed_at = now() where id = ${groupId} and status = 'running' returning id`;
      revealed = r.length === 1;
    }
    return { ok: true, giverId: a.giver_id, revealed };
  });
  if (out.error) return out;
  await notify(sql, { userId: out.giverId, groupId, kind: 'delivered', title: 'Your gift arrived',
    body: 'Your receiver confirmed it and said thank you. Check the chat.' }).catch(() => {});
  if (out.revealed) await notifyRevealed(sql, groupId).catch((e) => console.error('reveal notify failed', e.message));
  return { ok: true, revealed: out.revealed };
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

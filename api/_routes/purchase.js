import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { parseProof, validatePurchase } from '../../src/lib/purchase.js';
import { timeline } from '../../src/lib/timeline.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Your own purchase for one running group: GET status, POST to mark as bought with proof.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.method === 'GET' ? req.query?.groupId : req.body?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();

  const [g] = await sql`select g.id, g.budget, g.status, g.starts_at from groups g
    join assignments a on a.group_id = g.id and a.giver_id = ${user.id} where g.id = ${groupId}`;
  if (!g) return json(res, 404, { error: 'not_found' });

  if (req.method === 'POST') {
    if (g.status !== 'running') return json(res, 409, { error: 'group_closed' });
    const t = timeline(g.starts_at);
    if (t.phase === 'ended') return json(res, 409, { error: 'window_over' });
    const v = validatePurchase(req.body || {}, g.budget);
    if (v.errors) return json(res, 400, { error: 'invalid_purchase', fields: v.errors });
    const proof = parseProof(req.body?.proof);
    if (proof.error) return json(res, proof.error === 'proof_too_large' ? 413 : 400, { error: proof.error });
    await sql`insert into purchases (group_id, giver_id, item, price, proof, proof_type, late)
      values (${g.id}, ${user.id}, ${v.value.item}, ${v.value.price}, ${proof.buf}, ${proof.type}, ${t.phase !== 'buying'})
      on conflict (group_id, giver_id) do update set item = excluded.item, price = excluded.price, proof = excluded.proof, proof_type = excluded.proof_type, purchased_at = now()`;
  }

  const [p] = await sql`select item, price, late, purchased_at as "purchasedAt" from purchases where group_id = ${g.id} and giver_id = ${user.id}`;
  json(res, 200, { purchase: p || null });
});

import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser, endSession } from '../_lib/session.js';
import { repairDropout } from '../_lib/repair.js';

// GET  : download everything we hold about you (JSON).
// POST : delete your account. Body { confirmEmail } must match your email.
// Deleting removes your profile, wishlists, receipts, notifications and chat messages. Groups you play in are repaired quietly first
// (your Santa takes over your receiver), and you cannot delete while you still organise an unfinished group.
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const sql = db();

  if (req.method === 'GET') {
    const [profile] = await sql`select name, email, role, phone, address_line as "addressLine", city, state, pincode, created_at as "createdAt" from users where id = ${user.id}`;
    const groups = await sql`select g.name, g.kind, g.budget, g.status, (g.organizer_id = ${user.id}) as "organizedByYou", m.status as "yourStatus", m.is_participant as "playing"
      from members m join groups g on g.id = m.group_id where m.user_id = ${user.id} order by g.created_at`;
    const wishlists = await sql`select g.name as "group", w.title, w.price, w.url, w.note from wishlist_items w join groups g on g.id = w.group_id where w.user_id = ${user.id} order by g.name, w.position`;
    const purchases = await sql`select g.name as "group", p.item, p.price, p.late, p.purchased_at as "purchasedAt" from purchases p join groups g on g.id = p.group_id where p.giver_id = ${user.id}`;
    const notifications = await sql`select title, body, created_at as "createdAt" from notifications where user_id = ${user.id} order by created_at desc limit 500`;
    res.setHeader('Content-Disposition', 'attachment; filename="my-secret-santa-data.json"');
    return json(res, 200, { exportedAt: new Date().toISOString(), profile, groups, wishlists, purchases, notifications, note: 'Receipt photos and your Santa matches are not included in this file; matches stay secret until each group is revealed.' });
  }

  const confirm = String(req.body?.confirmEmail || '').trim().toLowerCase();
  if (confirm !== user.email.toLowerCase()) return json(res, 400, { error: 'email_mismatch' });

  const active = await sql`select name from groups where organizer_id = ${user.id} and status in ('open', 'drawn', 'running') order by name`;
  if (active.length) return json(res, 409, { error: 'organizes_active', groups: active.map((g) => g.name) });

  // Leave running groups the quiet way so nobody is left with a broken match.
  const running = await sql`select g.id from members m join groups g on g.id = m.group_id
    where m.user_id = ${user.id} and m.status = 'joined' and m.is_participant and g.status = 'running'`;
  for (const g of running) {
    const r = await repairDropout(sql, { groupId: g.id, userId: user.id });
    // No valid re-pairing exists: keep the account (and that group's draw) intact rather than break it.
    if (r.error === 'repair_impossible') return json(res, 409, { error: 'repair_impossible' });
  }

  await sql.begin(async (tx) => {
    // Threads where you were the receiver belong to your Santa's assignment, which is about to be removed with you.
    await tx`delete from messages m using assignments a where a.group_id = m.group_id and a.giver_id = m.giver_id and a.receiver_id = ${user.id}`;
    await tx`delete from members where user_id = ${user.id} or lower(email) = ${user.email.toLowerCase()}`;
    await tx`update groups set organizer_id = null where organizer_id = ${user.id}`;
    await tx`delete from otp_codes where lower(email) = ${user.email.toLowerCase()}`;
    await tx`delete from users where id = ${user.id}`; // wishlists, receipts, notifications, assignments, tasks cascade
  });
  endSession(res);
  json(res, 200, { ok: true });
});

import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { newInviteCode } from '../_lib/groups.js';
import { notifyMany } from '../_lib/notify.js';
import { PRIVATE_MAX, PRIVATE_MIN } from '../../src/lib/groups.js';

const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// "Run it again": a new private group with the same people (invited, not forced in), budget, rules and settings.
// The draw then avoids last round's pairs, and people's old wishlists come along when they join.
export default handler(async (req, res) => {
  if (!allow(req, res, ['POST'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.body?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();
  const [src] = await sql`select id, name, budget, status, wishlist_visibility, late_join from groups where id = ${groupId} and organizer_id = ${user.id} and kind = 'private'`;
  if (!src) return json(res, 404, { error: 'not_found' });
  if (!['revealed', 'cancelled'].includes(src.status)) return json(res, 409, { error: 'group_not_finished' });
  const [{ n }] = await sql`select count(*)::int as n from groups where organizer_id = ${user.id} and status = 'open'`;
  if (n >= 10) return json(res, 429, { error: 'too_many_open_groups' });

  const m = /^(.*) · round (\d+)$/.exec(src.name);
  const name = `${m ? m[1] : src.name} · round ${m ? Number(m[2]) + 1 : 2}`.slice(0, 80);
  const out = await sql.begin(async (tx) => {
    const [g] = await tx`insert into groups (name, kind, budget, organizer_id, invite_code, min_size, max_size, wishlist_visibility, late_join, previous_group_id)
      values (${name}, 'private', ${src.budget}, ${user.id}, ${newInviteCode()}, ${PRIVATE_MIN}, ${PRIVATE_MAX}, ${src.wishlist_visibility}, ${src.late_join}, ${src.id}) returning id, name`;
    const old = await tx`select id, user_id, email, is_organizer, is_participant from members where group_id = ${src.id} and status <> 'removed'`;
    const map = new Map();
    const org = old.find((o) => o.is_organizer);
    const others = old.filter((o) => !o.is_organizer);
    if (org) {
      const [nm] = await tx`insert into members (group_id, user_id, email, status, is_organizer, is_participant, joined_at) values (${g.id}, ${user.id}, ${user.email}, 'joined', true, ${org.is_participant}, now()) returning id`;
      map.set(org.id, nm.id);
    }
    // Everyone else is invited (not forced in) with one insert, then matched back to their old row by email.
    const made = others.length ? await tx`insert into members ${tx(others.map((o) => ({ group_id: g.id, user_id: o.user_id, email: o.email, status: 'invited', is_participant: true })))} returning id, lower(email) as email` : [];
    const newByEmail = new Map(made.map((m) => [m.email, m.id]));
    for (const o of others) map.set(o.id, newByEmail.get(o.email.toLowerCase()));
    const people = others.filter((o) => o.user_id).map((o) => o.user_id);
    // Rules carry over, and so does the organizer's own wishlist when they play too.
    const rules = await tx`select member_a, member_b from exclusions where group_id = ${src.id}`;
    for (const r of rules) if (map.has(r.member_a) && map.has(r.member_b)) {
      const [a, b] = [map.get(r.member_a), map.get(r.member_b)].sort();
      await tx`insert into exclusions (group_id, member_a, member_b) values (${g.id}, ${a}, ${b}) on conflict do nothing`;
    }
    await tx`insert into wishlist_items (group_id, user_id, title, url, price, note, position)
      select ${g.id}, user_id, title, url, price, note, position from wishlist_items where group_id = ${src.id} and user_id = ${user.id} and price <= ${src.budget}
        and exists (select 1 from members where group_id = ${g.id} and user_id = ${user.id} and is_participant)`;
    const [{ invite_code: code }] = await tx`select invite_code from groups where id = ${g.id}`;
    return { g, people, code };
  });
  const joinUrl = `${(process.env.APP_URL || '').replace(/\/$/, '')}/join/${out.code}`;
  await notifyMany(sql, { userIds: out.people, kind: 'rerun', email: true, link: joinUrl, title: `${user.name} started another round`,
      body: `“${out.g.name}” is ready. Open it to join: your old wishlist comes along, so you only need to tweak it. ${joinUrl}` }).catch(() => {});
  json(res, 201, { group: out.g });
});

import { db } from '../_lib/db.js';
import { allow, handler, json } from '../_lib/http.js';
import { currentUser } from '../_lib/session.js';
import { hasErrors, isComplete, validateWishlist } from '../../src/lib/wishlist.js';
import { loadPreviews, savePreviews, withPreview } from '../_lib/previews.js';
import { isUuid } from '../_lib/ids.js';


// Your own wishlist for one group. (A Santa reading their receiver's list arrives with the draw in Phase 5.)
export default handler(async (req, res) => {
  if (!allow(req, res, ['GET', 'PUT'])) return;
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: 'unauthenticated' });
  const groupId = req.method === 'GET' ? req.query?.groupId : req.body?.groupId;
  if (!isUuid(groupId)) return json(res, 400, { error: 'invalid_id' });
  const sql = db();

  const [g] = await sql`select g.id, g.name, g.budget, g.status, (g.status = 'running' and m.joined_at > g.starts_at) as late from groups g
    join members m on m.group_id = g.id and m.user_id = ${user.id} and m.status = 'joined' and m.is_participant
    where g.id = ${groupId}`;
  if (!g) return json(res, 404, { error: 'not_found' });

  if (req.method === 'PUT') {
    // Open groups for everyone; a late joiner can also fill in their list after the draw.
    if (g.status !== 'open' && !g.late) return json(res, 409, { error: 'group_closed' });
    const about = String(req.body?.about ?? '').trim();
    if (about.length > 500) return json(res, 400, { error: 'invalid_wishlist', list: 'Keep “about me” under 500 characters.', errors: [] });
    const v = validateWishlist(req.body?.items, g.budget);
    if (hasErrors(v)) return json(res, 400, { error: 'invalid_wishlist', list: v.list, errors: v.errors });
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext(${g.id + ':' + user.id}))`; // two saves at once must not interleave (the list has no unique key)
      if (about) await tx`insert into gift_prefs (group_id, user_id, about) values (${g.id}, ${user.id}, ${about}) on conflict (group_id, user_id) do update set about = excluded.about`;
      else await tx`delete from gift_prefs where group_id = ${g.id} and user_id = ${user.id}`;
      await tx`delete from wishlist_items where group_id = ${g.id} and user_id = ${user.id}`;
      for (const [i, it] of v.items.entries()) {
        await tx`insert into wishlist_items (group_id, user_id, title, url, price, note, position) values (${g.id}, ${user.id}, ${it.title}, ${it.url}, ${it.price}, ${it.note}, ${i})`;
      }
    });
    await savePreviews(sql, g.id, user.id, v.items.map((it) => it.url)); // link cards; never fails the save
  }

  const rows = await sql`select id, title, url, price, note from wishlist_items where group_id = ${g.id} and user_id = ${user.id} order by position`;
  const cards = await loadPreviews(sql, g.id, user.id);
  const items = rows.map((r) => withPreview(cards, user.id, r));
  const [pref] = await sql`select about from gift_prefs where group_id = ${g.id} and user_id = ${user.id}`;
  json(res, 200, { about: pref?.about ?? '', group: { id: g.id, name: g.name, budget: g.budget, status: g.status }, items, complete: isComplete(items.length) });
});

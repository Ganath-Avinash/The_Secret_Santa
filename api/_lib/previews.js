import { buildPreview } from '../../src/lib/linkPreview.js';

// Storage side of wishlist link cards on the Vercel/Postgres deployment. The fetching itself lives in
// src/lib/linkPreview.js and is shared with the AWS Lambda port. Everything here fails soft: if the table
// is missing (migration 012 not applied yet) or a fetch fails, wishlists work and just show no card.

// A link that gave no card is retried at most hourly (see the `fresh` test below).

// Map of "userId|url" -> { title, site, image } for one group.
export async function loadPreviews(sql, groupId, userId) {
  try {
    const rows = userId
      ? await sql`select user_id, url, title, site, image from link_previews where group_id = ${groupId} and user_id = ${userId} and (title is not null or image is not null)`
      : await sql`select user_id, url, title, site, image from link_previews where group_id = ${groupId} and (title is not null or image is not null)`;
    return new Map(rows.map((r) => [`${r.user_id}|${r.url}`, { title: r.title, site: r.site, image: r.image }]));
  } catch { return new Map(); }
}
export const withPreview = (map, userId, item) => ({ ...item, preview: (item.url && map.get(`${userId}|${item.url}`)) || null });

// After a save: fetch cards for links we have not seen (in parallel, bounded by buildPreview's own deadline),
// and drop cards for links that are no longer on the list.
export async function savePreviews(sql, groupId, userId, urls) {
  try {
    const want = [...new Set(urls.filter(Boolean))];
    const have = await sql`select url, (title is not null or image is not null) as ok, fetched_at > now() - interval '1 hour' as fresh
      from link_previews where group_id = ${groupId} and user_id = ${userId}`;
    const known = new Map(have.map((r) => [r.url, r]));
    const todo = want.filter((u) => { const k = known.get(u); return !k || (!k.ok && !k.fresh); });
    const got = await Promise.all(todo.map(async (u) => [u, await buildPreview(u)]));
    await sql.begin(async (tx) => {
      if (want.length) await tx`delete from link_previews where group_id = ${groupId} and user_id = ${userId} and url not in ${tx(want)}`;
      else await tx`delete from link_previews where group_id = ${groupId} and user_id = ${userId}`;
      for (const [u, p] of got) {
        await tx`insert into link_previews (group_id, user_id, url, title, site, image) values (${groupId}, ${userId}, ${u}, ${p?.title ?? null}, ${p?.site ?? null}, ${p?.image ?? null})
          on conflict (group_id, user_id, url) do update set title = excluded.title, site = excluded.site, image = excluded.image, fetched_at = now()`;
      }
    });
  } catch { /* previews are a nicety, never a reason to fail a save */ }
}

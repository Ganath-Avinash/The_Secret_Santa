# Wishlist link cards and the Amazon button

When someone saves a wishlist item with a link, the server fetches that page once and keeps a small card (title, site name, a re-hosted picture). The Santa's browser only ever talks to us, never to the shop.

All fetching is in one shared file, `src/lib/linkPreview.js`. It blocks private and internal addresses (SSRF), pins the connection to the address it checked, follows at most 3 redirects, limits time and size, keeps only real raster images up to 120 KB, and returns nothing on any problem, so a failure only means "no card".

| Deployment | Storage | What it needs |
|---|---|---|
| Vercel and Postgres | Table `link_previews`, written by `api/_lib/previews.js` | Run `npm run migrate` once (migration 012). Until then wishlists work and simply show no cards. Nothing else to configure. |
| AWS Lambda and DynamoDB | A `preview` attribute on each `WISH#` item, written by `backend/src/domain/wishlist.js` | Set `LINK_PREVIEWS=on` on the `api` Lambda. The function needs outbound internet (no VPC, as in the current stack) and a timeout of at least 15 s (it is 10 s today, because a save can wait up to 7 s for a slow shop). Off by default. |

The Amazon button (`src/lib/amazon.js`) opens an amazon.in search for the item name, or the receiver's own Amazon link when they pasted one, in a new tab with `rel="noopener noreferrer"`.

The demo video link is the one constant in `src/data/demo.js`. On Vercel the content security policy allows `youtube-nocookie.com` frames (`vercel.json`); Amplify sets no such policy.

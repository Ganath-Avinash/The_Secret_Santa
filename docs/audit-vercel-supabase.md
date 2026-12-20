# Audit: Vercel app and Supabase database

Branch `fix/audit-vercel`, cut from `main` at `044b42e` (the commit production was serving). Scope: the Vercel deployment (frontend and `/api`) and the Supabase Postgres schema. The AWS side (`backend/`, `infra/`) was not touched.

## How it was done

| Area | Method |
|---|---|
| Production (read only) | Vercel connector for deployments, domains and runtime errors; `curl` GETs against the live site for headers, health, auth walls and the cross-site write check. No accounts, no emails, no writes. |
| Supabase | **No Supabase connector was available**, so production was not queried. The schema was audited from `db/migrations`, and the fixes were tested on a throwaway local Postgres that imitates Supabase's `anon` / `authenticated` roles. Section "What you must do by hand" covers the production checks. |
| API | Every route read line by line, then a new 23-test end-to-end suite (`api/e2e.test.js`) that drives the real router against a real Postgres: sign-in, group, invites, wishlists, draw, chat, tasks, peek, purchases, delivery, reveal, dropout repair, account deletion, cancel, public pools, cron. |
| Dependencies | `npm audit` (all and `--omit=dev`): 0 vulnerabilities. |
| Frontend | Ran the app locally against the throwaway database, signed in through the real code flow, and scripted accessibility and overflow checks on every signed-in page at 375 px and 320 px wide. |

Runtime errors on production over the last 7 days: only an old `RESEND_API_KEY is not set` (Dec 17, since fixed) and one `DATABASE_URL is not set` health check on Dec 18. Nothing since.

## Findings

Severity is my judgement for this app (a small friend-group app, not a bank). "Fixed" means fixed in this branch and covered by a test unless noted.

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | **No row level security on any table.** Supabase publishes the `public` schema through its REST "Data API" to the `anon` role. With RLS off, anyone holding the anon key (it is designed to be public, and it ships in many tools and screenshots) could read or edit every table: addresses and phones, sign-in code hashes, receipt photos, and who gives to whom. The app itself is not affected because it connects directly as the table owner. | **High** (data exposure, if the Data API is on, which is Supabase's default) | Fixed by migration `013_security_hardening.sql`: RLS enabled on every table (a test fails if a future table forgets), and all privileges revoked from `anon` and `authenticated`, including as the default for tables added later. **You must run the migration (see below).** |
| 2 | **An organizer who also plays (O+P) could learn what others bought and see their receipts.** The group page returned each member's item and price to the organizer, and `/api/proof` served each receipt. A receipt or item can point at the receiver (shipping name, or an item copied from a visible wishlist), which spoils the pairing for the one person who must not see it. The earlier audit had already hidden pairings from playing organizers; this closed the same hole for purchases. | Medium (privacy) | Fixed. A playing organizer now gets only "someone has bought" and the totals; organizer-only users keep full receipts. The UI hides the "View proof" link accordingly and the purchase card copy no longer overpromises. |
| 3 | **Email abuse through our domain.** (a) `POST /api/auth/request` mailed a sign-in code to any address; the only limit was 5 per address per 10 minutes, so one machine could mail codes to unlimited strangers. (b) An organizer could create a group, invite 20 addresses per request, cancel the group and repeat, with the same invitation text sent from our domain. Both burn the Resend quota and the domain's sender reputation. | Medium | Fixed. Sign-in codes: 20 per client address per hour (new `otp_codes.ip` column). Invitations: 150 per organizer per day, counted across all their groups. Both return 429. The sign-in limit skips itself if the column is missing, so deploying before migrating cannot break sign-in. |
| 4 | **Ids that are not ids caused 500s.** The id check `[0-9a-f-]{36}` accepts 36 dashes, which then fails the database cast, answers 500 and logs a stack trace. Any signed-in user could fill the logs with errors. Malformed JSON bodies also surfaced as 500. | Low | Fixed with one strict UUID check (`api/_lib/ids.js`) shared by all 19 routes, and the error handler now turns caller mistakes (4xx from the platform, Postgres `22P02`) into 400 without logging them as server errors. |
| 5 | **Duplicate-invite race.** Two parallel invitations of the same address hit the unique index and returned 500 (and the loser would have emailed twice). | Low | Fixed with `on conflict do nothing`; only the request that inserted sends the email. Found by the concurrency test, which failed 4 runs out of 4 before the fix. |
| 6 | **Wishlist saves could interleave.** Save is delete-then-insert with no unique key, so two simultaneous saves could leave duplicates or more than the 10-item cap. I could not reproduce it in 8 parallel saves; the cause is real, so it is closed rather than left. | Low | Hardened with a per-person advisory lock inside the save transaction. |
| 7 | **Stale "status" after the last thank-you.** The delivery endpoint answered with the group status read before the confirmation, so the very request that triggered the reveal said `running`. | Low | Fixed. |
| 8 | **Notification text could create links to other sites.** Notifications turn any `https://...` into a clickable "Open the link". Notification text includes words other people type (a group name, a person's name), so a group called `https://evil.example` became a clickable link inside a trusted page. | Low to medium (phishing) | Fixed. Only links to our own origin become clickable (`src/lib/links.js`, tested against look-alikes such as `santa.example.com.evil.example`). |
| 9 | **Sign-in redirect dropped the query string.** An email link such as the wishlist reminder (`/wishlist?group=...`) sent a signed-out person to sign in and then to `/wishlist` without the group. | Low (bug) | Fixed, with the allow-list widened only to a plain `?a=b&c=d` query. Open redirects (`//host`, `https://`, `javascript:`, `?next=https://`) are refused; tested. |
| 10 | **Mobile: signed-in pages were wider than the screen.** On a 375 px phone the group page was 426 px wide: the page zoomed out and buttons ("Peek at wishlist", "Shop") were cut off on the right. Cause: single-column CSS grids sized to their widest child. At 320 px, every page's header and the details form also overflowed. | Medium (mobile UX) | Fixed in the shared grid rules; verified 0 px horizontal overflow on all signed-in pages at 375 px and 320 px. |
| 11 | **Accessibility.** Radio and checkbox targets were 18 px, several links and chips under 40 px high, and the notification list had repeated, unnamed "Open" / "Mark read" controls. | Low | Fixed (24 px controls, 44 px rows, names that include the notification title). Everything else on the checklist was already fine: one `h1` per page, no heading jumps, every input labelled, every image has alt text, visible focus ring on keyboard focus, `lang` set, no duplicate ids. |
| 12 | Missing index on `groups(organizer_id)`, used by the group list, the 10-open-group cap and now the invitation cap. | Low | Fixed in migration 013. |

## Checked and found sound (with evidence)

- **Headers on production:** CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies all present on the live site; API answers are `Cache-Control: no-store`.
- **Auth walls:** `/api/me` and every data route answer 401 without a session; the daily job answers 401 without the cron secret (also covered by a test that a signed-in user cannot run it and that an unset secret never matches an empty one); a cross-site POST is refused with 403 on production.
- **`.env`, `.git`, `package.json` on the live site** return the app's HTML page (the single-page-app fallback), not files.
- **Sign-in codes:** 5-try limit holds under 12 parallel guesses, codes are single use, hashed with a server secret, and a wrong or locked code never reveals whether the account exists.
- **Pairing privacy:** players get 404 on the reveal route until the reveal; the Santa's id never appears in the receiver's chat payload; outsiders cannot probe group or chat ids (404, not 403); receivers cannot fetch a receipt; the Santa sees the address only while the group is running.
- **Tasks:** one open task at a time, the one-time link works only for the receiver, a second answer is refused.
- **Dropout repair and account deletion:** after a player leaves (or deletes their account) the draw is still one valid loop of the remaining people, only affected matches lose their chat, purchase and thank-you, and the person can no longer reach the group.
- **SQL injection:** every query is parameterised; the single `sql.unsafe` call uses a constant string. **SSRF** in the wishlist link cards: address checks, pinned connections, hop-by-hop redirect checks and byte limits are all in place and tested.
- **Costs of the new limits:** none for normal use (20 codes an hour from one address and 150 invitations a day are far above what a friend group needs).

## Known limits left as they are

- The write rate limiter is per serverless instance and in memory, so it stops runaway scripts but not a distributed attack. The new sign-in and invitation limits live in the database and are not per instance. A shared store such as Upstash Redis would be the next step if abuse ever shows up.
- Sessions are stateless 14-day tokens: signing out clears the cookie but does not invalidate a copied token. Acceptable here; rotating `SESSION_SECRET` signs everyone out if ever needed.
- The CSP allows inline scripts (the theme is set before first paint). Moving that script to a hashed one would allow a stricter policy.
- The one-time task link is stored in plain text inside the receiver's own notification body (it has to be shown to them). Only that receiver can read it.
- Proof images live in the database. Fine at this size; object storage would be the next step.

## What you must do by hand

1. **Run migration 013 on the Supabase database** (finding 1, 3, 12). Do this before or together with the deploy of this branch; the code works either way, but the RLS protection only exists once the migration has run. From your machine, with the production connection string in `.env.local`:

   ```powershell
   npm run migrate
   ```

   Or paste `db/migrations/013_security_hardening.sql` into the Supabase SQL editor (then also run `insert into schema_migrations (name) values ('013_security_hardening.sql');` so the runner does not repeat it; repeating is harmless, the file is idempotent).
2. **Confirm in Supabase** (Dashboard, Advisors, Security Advisor): no "RLS Disabled in Public" warnings remain. If you are certain nothing uses the Data API you can also switch it off under Project Settings, Data API.
3. **Check the app still works after the migration.** It connects as the table owner (`postgres`), which bypasses RLS, so nothing should change. If sign-in ever fails with `permission denied`, the connection string is using a different role; tell me and I will adjust.
4. **Rotate nothing**, but if you ever pasted the Supabase `anon` or `service_role` key anywhere public, rotate it in Project Settings, API.
5. **Future migrations:** every new table needs `alter table ... enable row level security;` in the same file. `api/e2e.test.js` fails when a table forgets.

## Running the new tests

The 23 end-to-end tests need a local Postgres and are skipped otherwise (they refuse any database that is not on `localhost`, so they can never touch production):

```powershell
docker run --rm -d -e POSTGRES_PASSWORD=pw -p 54329:5432 postgres:16
$env:DATABASE_URL = 'postgres://postgres:pw@localhost:54329/postgres'
npm run migrate
$env:TEST_DATABASE_URL = $env:DATABASE_URL
npm test
```

Without `TEST_DATABASE_URL`, `npm test` runs the 125 other tests only.

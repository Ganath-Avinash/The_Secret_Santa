# The Secret Santa

Private gift draws with quiet dropout repair.

## What it does
- **Three roles.** Organizer (runs groups and sees every pairing, since they do not play), Organizer + Participant (runs and plays), Participant (plays in a friend's group or a public pool).
- **Groups.** Private groups by invite link or email (3 to 30 people, one budget), or public pools at ₹100, ₹250, ₹500, ₹1,000 and ₹2,000 that draw at 20 people, or after 48 hours with 10 or more.
- **Wishlists.** 3 to 10 items per group, each priced within the budget.
- **The draw.** One shuffled ring on the server: nobody draws themselves, and each Santa sees only their receiver, their wishlist (10-second peeks) and their delivery address.
- **The week.** Buy by day 5 with a receipt photo, deliver by day 7, day-4 reminders, anonymous chat, mini-tasks that unlock clues, playful dares.
- **The reveal.** Each receiver confirms with a thank-you; when the last one does (or 14 days after the draw), everyone learns who their Santa was.
- **When plans change.** Dropouts are repaired quietly (their Santa takes over their receiver), and organizers can cancel a group.

The full user guide lives in the app at `/how-it-works`. Audits: [docs/security-audit.md](docs/security-audit.md), [docs/design-audit.md](docs/design-audit.md).

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Stack: Vite + React + React Router, plain CSS with design tokens. See [design.md](design.md) for the design system, sections, and seasonal theme hooks.

## Backend (Phase 0)
- `api/` Vercel serverless functions, `db/migrations/` plain SQL, `scripts/migrate.mjs` runner.
- Setup: copy `.env.example` to `.env.local`, set `DATABASE_URL`, run `npm run migrate`.
- Local full stack: `npm run dev:api` (Vercel CLI). UI only: `npm run dev`.
- Checks: `npm run verify` (tests + build).

## Local full stack (Phase 1)
One command: `npm run dev:local` starts both (stop with Ctrl+C). Or two terminals: `npm run api` (functions on :3001, reads `.env.local`) and `npm run dev` (UI on :5173, proxies `/api`). With `RESEND_API_KEY` empty, sign-in codes print in the API terminal instead of being emailed.

## Runbook

**Environment (Vercel, Production):** `DATABASE_URL` (Supabase pooler, port 6543), `SESSION_SECRET`, `APP_URL`, `RESEND_API_KEY`, `MAIL_FROM`, `CRON_SECRET`. Preview deployments have no database on purpose.

**Database changes:** add a numbered file in `db/migrations/` (additive only, local and live share one database), then `npm run migrate`.

**Daily job:** Vercel cron calls `/api/cron-tick` at 06:00 UTC with `Authorization: Bearer $CRON_SECRET`. It draws full or expired public pools, sends day-4 buy reminders, and marks tasks past their 24 h deadline as missed.

**When something goes wrong:**
- *Requests answer 503 "timeout":* the database pooler stalled; the API rebuilds its connections, so a retry works. If it keeps happening, check Supabase status.
- *Someone drops out mid-game:* the organizer removes them on the group page; the ring is repaired and both affected people are told.
- *The whole group has to stop:* the organizer uses "Cancel group".
- *Emails not arriving:* check the Resend dashboard for the `MAIL_FROM` domain; sign-in codes print to the API log when `RESEND_API_KEY` is empty locally.

## Privacy

- We keep: your name, email, role, shipping address (stored for delivery; the app does not show it to other players), wishlists, chat messages, task answers and purchase proof images.
- Your Santa's identity is never sent to you before the reveal; the organizer of a private group can see proof images but not who gives to whom until the reveal.
- Sign-in uses one-time email codes; no passwords are stored.
- Deleting a group removes its draw, chat, tasks, proofs and thank-yous.

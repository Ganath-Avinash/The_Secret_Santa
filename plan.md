# The Secret Santa — Build Plan (`plan.md`)

Status: draft v1. Every feature in the final feature list maps to one phase. Each phase = one branch (`feat/pN-name`) = one PR, reviewed before the next starts. `design.md` is updated in the same commit as any UI change.

## 1. Stack (recommended defaults, see "Open decisions")

| Layer | Choice | Why |
|---|---|---|
| Frontend | existing Vite + React + Router | already built |
| API | Vercel serverless functions in `/api` (Node, ESM) | same repo, same deploy as the site |
| Database | Postgres on **Supabase** (plain SQL migrations in `/db/migrations`, `postgres` driver, no ORM) | free tier, Vercel friendly, private storage included |
| File storage (proof of purchase) | Supabase Storage, **private** bucket, signed URLs | proofs are never public |
| Auth | Email OTP: 6-digit code, hashed, 10 min expiry, 5 attempts. Session = signed httpOnly cookie (`jose` JWT, 14 days) | no passwords to leak; matches "name + email + code" |
| Email | Resend, sender on `ganathavinash.site` (SPF/DKIM/DMARC) | decided |
| Scheduling | Vercel Cron (hourly) for deadlines, reminders, task expiry | no worker needed |
| Realtime | Short polling (5 s for chat, 20 s for notifications) | serverless has no sockets; simple and reliable |
| Tests | Vitest for pure logic (randomizer, timeline, budget rules) + manual browser checks | token efficient, covers what can break silently |
| Deploy | Vercel (preview per PR) | decided |

## 2. Data model (final shape, built incrementally)

```
users(id, name, email unique, role, address, created_at)
otp_codes(id, email, code_hash, expires_at, attempts, used_at)
groups(id, name, kind[private|public], budget_tier, budget_min, budget_max, organizer_id,
       invite_code, status[open|drawn|running|revealed|cancelled], min_size, max_size,
       drawn_at, starts_at)
members(id, group_id, user_id|null, email, status[invited|joined|removed], is_participant)
wishlist_items(id, member_id, title, url, price, image, note)        -- 3..10, price within tier
assignments(id, group_id, santa_member_id, receiver_member_id)       -- one-to-one derangement
purchases(id, assignment_id, item_id, proof_path, marked_at, deadline_ok)
messages(id, assignment_id, from_role[santa|receiver], body, anonymous bool, created_at)
tasks(id, assignment_id, title, due_at, status[sent|done|missed], penalty, clue_id)
clues(id, assignment_id, text, unlocked_at)
notifications(id, user_id, kind, body, anonymous, read_at, created_at)
deliveries(id, assignment_id, confirmed_at, thank_you_body)
reveals(group_id, revealed_at)
```

Key access rules (enforced in the API, never trusted from the client):
- A Santa can read exactly one wishlist: the one for their assignment.
- A receiver never sees `santa_member_id` until `reveals.revealed_at` is set.
- Anonymous message/notification payloads never include the sender id.

## 3. Phases

### Phase 0 — Foundation
Scope: `/api` skeleton, DB connection, migration runner, env handling (`.env.example`), shared fetch client + `AuthProvider` stub, `vercel.json` (SPA rewrites + cron), CI-less `npm run verify` (build + tests).
Depends on: nothing. Needs from you: Supabase project + `DATABASE_URL`, Vercel project linked.
Done when: `/api/health` returns DB ok locally and on a Vercel preview.

### Phase 1 — Sign-in with email verification
Features: **Sign-In with Email Verification**.
Scope: `/auth` page in the two-column layout from the reference (form left, visual panel right, our palette and tokens, sign in / sign up tabs; fields: name, email, 6-digit code), `POST /api/auth/request`, `POST /api/auth/verify`, `GET /api/me`, `POST /api/auth/logout`, Resend email template, rate limits, protected-route wrapper.
Depends on: P0, Resend key + domain DNS.
Done when: a real email arrives, correct code signs in, wrong/expired/reused code is rejected, 6th attempt is locked out, refresh keeps the session.

### Phase 2 — Role selection and profile
Features: **Role Selection** (O, O+P, P).
Scope: `/options` (how-it-works card + 3 role cards), `/details` (name, delivery address, phone optional), `PATCH /api/me`, role stored per user and per group (an organizer can still join another group as P).
Depends on: P1.
Done when: role is saved, routes redirect by role (O -> create group, P -> join).

### Phase 3 — Groups, invites and public budget pools
Features: organizer creates group and adds members by email; participant joins private group by invite link; **public random groups by budget tier**.
Scope: `/group` page, create group (name, budget tier), add/remove members by email (invite email via Resend), invite link `/join/:code`, public tiers (default ₹100, ₹250, ₹500, ₹1000, ₹2000, editable in `config`), pool auto-fills to 10-20, member list with join status. O-only organizers are excluded from participants.
Depends on: P2.
Done when: invite email + link both join the right group; a P user lands in a pool of the chosen tier; capacity and duplicate checks hold.

### Phase 4 — Budget-restricted wishlist
Features: **Budget-Restricted Wishlist** (3 min, 10 max, every item within the group budget).
Scope: `/wishlist` editor, item fields (title, link, price, image, note), server-side validation of count and price against `budget_min..budget_max`, "ready" state when >= 3, optional product search providers behind one adapter (`/api/products/search`) so the source can change later.
Depends on: P3.
Done when: 2 items blocks "ready"; an 11th item or an over-budget price is rejected by the API, not only the UI.

### Phase 5 — Randomization, partner reveal and wishlist access control
Features: **One-to-One Randomization**, **Partner Reveal and Restricted Wishlist Access**.
Scope: pure `derangement(memberIds)` (no self, one gift out, one gift in, deterministic with a seed for tests), draw endpoint (organizer for private, auto for public when full or at deadline), requires every participant to be "ready", writes `assignments`, flips group to `drawn`, "Reveal my partner" screen (envelope animation reused from landing), partner wishlist page, API guard that returns 403 for any other wishlist.
Depends on: P4.
Done when: tests prove a derangement for sizes 3..20 over many seeds; a Santa requesting any wishlist except their receiver's gets 403; re-draw is blocked.

### Phase 6 — 7-day game timeline
Features: **7-Day Game Timeline** (Day 5 purchase deadline, Day 7 delivery day, early purchase allowed).
Scope: `starts_at` set at draw, `timeline.js` (pure: day number, phase, deadlines), timeline bar in `/game`, hourly cron: Day 3/4/5 reminder emails to Santas who have not purchased, Day 5 lock of "mark as purchased", Day 7 delivery window banner, status per Santa for the organizer.
Depends on: P5.
Done when: with a faked clock the group moves through Day 1..7 correctly and reminders send once only.

### Phase 7 — Mark as purchased with proof
Features: **Mark as Purchased with Proof**.
Scope: per-item "Mark as Purchased" button on the receiver's wishlist, upload (image/PDF, max 5 MB, type sniffed server side) to the private bucket, `purchases` row, organizer can view proof, receiver cannot, allowed any time before the Day 5 deadline, receiver gets a quiet "your gift is on the way" notification with no sender info.
Depends on: P6.
Done when: the button is disabled without a proof file, a late attempt is rejected, only the Santa and the organizer can open the proof URL.

### Phase 8 — Notifications and the 10-second peek nudge
Features: **10-Second Wishlist Peek Notification**.
Scope: notification table + bell in `Header` (poll 20 s), client timer on the partner wishlist page: after 10 s of the tab being visible, one `POST /api/peek` (client sends no identity of the receiver beyond the route), server de-dupes to at most one nudge per Santa per receiver per 6 hours, receiver sees "Someone is checking your wishlist - get ready for your gift!", payload carries no Santa id.
Depends on: P5 (wishlist access) and P6 (running game).
Done when: leaving the page before 10 s sends nothing; staying 10 s sends exactly one; the receiver's API response contains no sender field.

### Phase 9 — Anonymous messages and email mini-tasks
Features: **Anonymous Messages and Mini-Tasks (via email)**, **Anonymous / Normal Chat Toggle** (anonymous half).
Scope: `/game/chat` thread per assignment (Santa <-> receiver) with an "Anonymous" toggle on the composer (default on while not revealed), messages from the receiver side always show "Your Santa", mini-task engine: task bank (small, safe, game-like), Santa picks or auto-sends a task, receiver gets an email with a one-time link, deadline 24 h, complete = unlock a hidden clue, miss = penalty (see decisions), cron marks missed tasks.
Depends on: P6 (timeline, cron), P8 (notifications).
Done when: tasks arrive by email, completion unlocks a clue, a miss applies the penalty once, and no payload leaks the Santa's id.

### Phase 10 — Delivery confirmation, thank-you and group-wide reveal
Features: **Delivery Confirmation and Thank-You Message**, **Group-Wide Reveal Condition**, **Anonymous / Normal Chat Toggle** (normal half).
Scope: receiver "I received my gift" button with a thank-you message, Santa gets the message while still anonymous to the receiver, group progress meter ("7 of 12 thank-yous"), reveal fires only when every participant has confirmed, flips `reveals`, reveal animation, chat becomes normal (names shown, anonymous toggle off), results and emails to everyone.
Depends on: P7, P9.
Done when: 11 of 12 confirmations keep identities hidden; the 12th triggers the reveal exactly once; after reveal the toggle is off and names show.

### Phase 11 — Hardening and launch
Scope: emergency cancellation and replacement (quiet sorry message, see earlier spec), organizer dashboard, empty/error/loading states, accessibility pass, rate limits on every write endpoint, privacy copy, README runbook, production deploy on Vercel with `ganathavinash.site`.
Depends on: all.
Done when: full run-through with 4 real accounts passes the end-to-end checklist in section 5.

## 4. Feature -> phase map

| Feature in the list | Phase |
|---|---|
| Sign-in with email verification | 1 |
| Role selection (O / O+P / P) | 2 |
| Organizer creates group, adds members by email | 3 |
| Participant joins via invite link | 3 |
| Public random groups by budget tier | 3 |
| One-to-one randomization (private and public) | 5 |
| Budget-restricted wishlist, 3 to 10 items | 4 |
| Partner reveal and restricted wishlist access | 5 |
| 7-day timeline, Day 5 and Day 7 | 6 |
| 10-second peek notification | 8 |
| Anonymous messages and email mini-tasks, penalty, clues | 9 |
| Mark as purchased with proof | 7 |
| Delivery confirmation and thank-you | 10 |
| Group-wide reveal condition | 10 |
| Anonymous / normal chat toggle | 9 (anonymous) and 10 (normal) |
| Emergency cancellation | 11 |

## 5. Verification (every phase)
1. `npm run build` passes and `vitest` passes.
2. Acceptance criteria of the phase checked in a real browser (Browser pane), including one negative case.
3. PR compare URL and a short "what was built / how it works" note posted, then stop for review.

## 6. Open decisions (defaults will be used unless you change them)
1. **Backend + DB**: Vercel functions + Supabase Postgres + Supabase private storage (recommended).
2. **Public budget tiers**: ₹100, ₹250, ₹500, ₹1000, ₹2000.
3. **Penalty for a missed task**: the receiver loses that task's clue and the Santa gets a playful "dare" card shown in chat; no real-money or social-pressure penalties.
4. **Clues**: generated only from fields the Santa filled in themself (first letter of city, month of joining, etc.), revealed one per completed task.
5. **Public pool start**: auto-draw when 20 join, or 10+ join and the 48 h fill window ends.
6. **Product search source**: manual link + price entry first, API adapter added in Phase 4 once you choose a provider.

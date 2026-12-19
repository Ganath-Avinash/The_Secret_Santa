# Requirements gap report

Audited branch: `claude/e2e-walkthrough-fixes` (it contains every other feature branch, so this is the whole app as it stands). Date: 2026-12-19. Read-only audit: no code was changed.

**How to read the status**
- **Done**: the behaviour exists and something proves it (an automated test, or a step in `docs/manual-test-checklist.md`).
- **Partial**: the behaviour exists but is incomplete, or it works with no test of any kind.
- **Missing**: not there.

I could not run `vitest` here (the `node_modules` on your machine are the Windows build). Where I say "tested", I read the test file; I did run the draw algorithm directly with Node to check the edge cases and timings quoted below.

**Stack as built:** Vite + React, Vercel serverless functions, Supabase Postgres, Resend email, own email-code login. **Nothing runs on AWS yet.**

---

## 1. Functional features (F01 to F58)

| ID | Feature | Status | Proof | Note |
|---|---|---|---|---|
| F01 | Registration | Done | `api/_routes/auth/verify.js`, checklist §1 | Sign-up is by email code, no password. |
| F02 | Login | Done | `auth/request.js`, `auth/verify.js`, `otp.test.js` | Code is hashed, 10 min expiry, 5 tries. |
| F03 | Logout | Done | `auth/logout.js` | Clears the cookie. |
| F04 | Profile | Done | `api/_routes/me.js`, `profile.test.js`, `pages/Account.jsx` | Name, role, phone, address. |
| F05 | Password recovery | Done (by design) | n/a | There is no password; a new email code is the recovery. |
| F06 | Session management | Partial | `api/_lib/session.js` | Signed 14-day cookie. No server-side revoke ("log out everywhere"). Cognito would replace this on AWS. |
| F07 | Create event | Done | `api/_routes/groups.js` | Max 10 open groups per organizer. |
| F08 | Event name | Done | `groups.js`, `src/lib/groups.js` | |
| F09 | Event description | **Missing** | `db/migrations/003_groups.sql` | No description column. |
| F10 | Budget (min and max) | Partial | `budget.test.js` | Only a **maximum** (₹50 to ₹50,000). No minimum. |
| F11 | Event dates | Partial | `src/lib/timeline.js` | Dates are fixed from the draw day (buy by day 5, deliver by day 7). The organizer cannot set a join deadline or exchange date. Public pools have a fill deadline. |
| F12 | Invite link | Done | `api/_lib/groups.js` | 10 characters from a 32-letter alphabet (about 50 bits). |
| F13 | View participants | Done | `api/_routes/group.js` | |
| F14 | Manage participants | Done | `group-members.js` | Invite by email, remove before or after the draw. |
| F15 | Event status | Done | `003_groups.sql` | open, drawn, running, revealed, cancelled. |
| F16 | Join by link | Done | `api/_routes/join.js`, checklist §2 | |
| F17 | Participant details | Done | `profile.js` | Address is required before joining. |
| F18 | View event details | Done | `join.js` GET, `pages/Join.jsx` | |
| F19 | Participation status | Done | `join.js` (`myStatus`) | |
| F20 | Leave event | Done | `group-members.js` DELETE (self row) | Works after the draw too (triggers repair). |
| F21 | Duplicate prevention | Done | `members_group_email` unique index, `joinAsParticipant` | |
| F22 | Create wishlist | Done | `api/_routes/wishlist.js` | 3 to 10 items required before the draw. |
| F23 | Edit wishlist | Done | `wishlist.js` PUT | Open groups only (late joiners can edit). |
| F24 | Delete items | Done | same | Save replaces the list. |
| F25 | Multiple items | Done | `wishlist.test.js` | |
| F26 | Wishlist privacy | Done | `wishlist.js`, `peek.js`, `wishlists.js` | Own list, or the Santa's 10-second peek (receiver is alerted). Organizer can switch to "everyone sees". |
| F27 | Gift preferences | Partial | `wishlist_items.note` | Each item has a note. There is no "about me" section (interests, sizes, allergies, dislikes). |
| F28 | Random assignment | Done | `api/_lib/draw.js` (`crypto.randomInt`) | |
| F29 | No self-assignment | Done | `src/lib/draw.js`, `005_assignments.sql` (CHECK) | Also enforced by the database. |
| F30 | Restricted pairs | Done | `exclusions.js`, `OrganizerRules.jsx` | Private groups only, max 40 rules. |
| F31 | One-to-one | Done | `005_assignments.sql` (two unique keys), `draw.test.js` | Database guarantees it. |
| F32 | Verify before saving | Partial | `makeAssignments` builds only valid results | There is no separate "verify the finished draw" step, only construction plus database constraints. Exclusions are not re-checked after building. |
| F33 | Private reveal | Done | `api/_routes/receiver.js`, checklist §6 | |
| F34 | Draw status | Done | `groups.status`, `group.js` | |
| F35 | Draw integrity | Done | `drawGroup` (`for update` lock and `status = 'open'` check) | A second or repeated draw is refused. No test. |
| F36 | Add restricted pairs | Done | `exclusions.js` | |
| F37 | Mutual restriction | Done | `draw.js` (both directions added) | |
| F38 | Validate restrictions | Partial | `draw.js` returns `no_valid_draw` | Checked only when you press Draw. No warning when you add the rule that makes it impossible. |
| F39 | Impossible-draw message | Done | `groupErrors.js`, checklist §7 | |
| F40 | Retry / alternative | Done | `src/lib/draw.js` | 30 shuffles, then a randomised depth-first search with a 200,000-step cap, so it never loops forever. |
| F41 | Dropout detection | Done | `group-members.js`, `account.js` | Triggered by organizer removal, self-leave or account deletion. |
| F42 | Remove participant | Done | `repair.js` | |
| F43 | Reassignment | Done | `api/_lib/repair.js` | Santa of the leaver takes over the leaver's receiver (A to X to B becomes A to B). Nobody else changes. |
| F44 | Preserve privacy | Done | `repair.js`, `security-audit.md` | See decision D1 below (the non-playing organizer can see pairings). |
| F45 | Notify affected users | Done | `repair.js` | Both people get a private note. Neither is told who the other is. |
| F46 | Maintain constraints | **Partial (real gap)** | `repair.js` | Self-assignment is safe, but **the organizer's "must not match" rules are not re-checked**. If A and B are excluded and X (between them) leaves, A is silently assigned B. Late joiners (`late.js`) do check rules; dropouts do not. |
| F47 | Reassignment validation | **Missing** | none | Follows from F46: the repaired ring is never validated. |
| F48 | Reassignment history | **Missing** | none | Old assignments are deleted. No version table or log. |
| F49 | Dashboard | Done | `pages/Groups.jsx` | Groups created and joined. |
| F50 | Event overview | Done | `group.js`, `pages/GroupDetail.jsx` | Participants, wishlist readiness, purchases. |
| F51 | Assignment dashboard | Done | `receiver.js`, `GroupDetail.jsx` | |
| F52 | Budget reminder | Done | `GroupDetail.jsx`, `wishlist.js` | |
| F53 | Notifications | Partial | `api/_lib/notify.js` | In-app plus email for invite, draw, reminders (wishlist, buy), repair, cancel, reveal. **No "you joined" confirmation** and the organizer is not told when someone joins. |
| F54 | Close event | Done | `cancel.js`, `reveal.js` | Cancel any time; the event ends itself at the reveal (or after 14 days). There is no separate "mark complete" button. |
| F55 | Responsive | Done | 35 `@media` rules in `src/styles/`, `docs/design-audit.md` | Not re-tested on devices by me. |
| F56 | Error handling | Done | `http.js` (generic 500), `groupErrors.js` | |
| F57 | Empty states | Done | `Groups.jsx`, `ChatCard.jsx`, `OrganizerRules.jsx` | |
| F58 | Loading states | Done | 15 loading hooks in `src/` | |

## 2. Core algorithm

| Rule | Status | Proof | Note |
|---|---|---|---|
| 1. No self | Done | `draw.test.js` | |
| 2. No restricted pair | Done | `draw.test.js` ("never produces a forbidden pair") | Not applied on dropout repair (F46). |
| 3 to 5. One giver and one receiver each | Done | `draw.test.js`, DB unique keys | |
| 6. Valid before publishing | Partial | see F32 | |
| 7. Random, not predictable | Done | `crypto.randomInt`, shuffle | |
| Matching approach | Partial (by design) | `src/lib/draw.js` | Builds **one single loop** (A to B to C to A), not a general bipartite matching with Hopcroft-Karp. The loop is what makes the quiet repair always possible. Trade-off: some valid one-to-one matchings are refused. I tested two separate triangles (valid matching, two loops) and it answers "impossible". |
| Feasibility detection | Done | `draw.test.js` ("returns null") | A 3-person group where everyone excludes everyone is detected. A heavily restricted 30-person case gave up after about 0.6 s with the same "no draw possible" answer; with a step cap it cannot always tell "impossible" from "gave up". |
| Retry handling | Done | step cap in `makeAssignments` | |
| Concurrency | Done | `drawGroup`, `repairDropout` lock the group row | Works, but there is **no test** (T18, E12). |
| Atomicity | Done | `sql.begin` around the draw | Assignments are inserted in one transaction. |
| Algorithm timing | Done | my Node run | About 0.02 ms per draw for 10 to 30 people without rules. |

## 3. Security and privacy (S01 to S12)

| ID | Status | Proof | Note |
|---|---|---|---|
| S01 Authentication | Done | `currentUser` on every route | |
| S02 Authorisation | Done | queries scoped by user and membership | One 404 for "missing" and "not yours". |
| S03 Organizer permissions | Done | `organizer_id = user.id` in every organizer route | |
| S04 Assignment privacy | Partial (decision D1) | `receiver.js`, `reveal.js` | A player sees only their receiver. An organizer who does **not** play can read all pairings while the game runs (added on purpose after the audit). |
| S05 Wishlist privacy | Done | see F26 | |
| S06 API validation | Done | validators in `src/lib/*`, `profile.js`, uuid checks | Hand-written, no schema library. |
| S07 Data protection | Partial | `security-audit.md` | HTTPS and provider-side encryption only. Address and phone are shown to the Santa by design. Receipt images sit in the database. |
| S08 Invite tokens | Done | `newInviteCode` | |
| S09 Input validation | Done | `wishlist.js`, `profile.js`, magic-byte image check | |
| S10 Rate limiting | Partial | `http.js`, `auth/request.js` | Email codes are limited per email in the database. Write limit is per server instance and in memory, so it resets and does not hold across instances. |
| S11 Secret management | Done | env vars, `.env.local` ignored | |
| S12 Audit logs | **Missing** | none | `console.error` only. No record of draws, removals, repairs or settings changes. |

## 4. Tests

Existing automated tests (all under `src/lib/` or `api/_lib/`): draw, wishlist, budget, groups, timeline, calendar, tasks, purchase, otp, profile, rate limit, health. **There are no API or database integration tests**, so nothing automated proves privacy, concurrency or repair. `docs/manual-test-checklist.md` walks through setup, join, budget, wishlists, draw, reveal and the impossible-draw guard. It does **not** cover dropout, reassignment or two organizers.

| ID | Status | Proof / gap |
|---|---|---|
| T01 Register | Done | checklist §1 (manual) |
| T02 Login valid | Done | checklist §1, `otp.test.js` |
| T03 Login invalid | Done | `otp.test.js` (wrong code), attempt limit in `verify.js` |
| T04 Create event | Done | checklist §1 |
| T05 Join by link | Done | checklist §2 |
| T06 Join twice | Partial | behaviour exists (`joinAsParticipant`, unique index); no test |
| T07 Budget | Done | `budget.test.js`, checklist §3 |
| T08 Add wishlist | Done | `wishlist.test.js`, checklist §4 |
| T09 Edit wishlist | Done | checklist §4 |
| T10 Generate | Done | `draw.test.js`, checklist §5 |
| T11 Self-assignment | Done | `draw.test.js` |
| T12 Restricted pair | Done | `draw.test.js` |
| T13 One-to-one | Done | `draw.test.js` |
| T14 See only own | Done | checklist §6 (manual only) |
| T15 Drop out after draw | Partial | `repair.js` exists; no test |
| T16 New assignments valid | **Missing** | no test, and exclusions are not re-applied (F46) |
| T17 Unauthorised access | Partial | enforced in code; manual only for wishlists, no automated test |
| T18 Two simultaneous draws | Partial | row lock exists; no test |

| ID | Status | Proof / gap |
|---|---|---|
| E01 One participant | Done | `min_size` check in `api/_lib/draw.js`, `draw.test.js` ("rejects fewer than two") |
| E02 Two participants | Partial | algorithm handles 2 (checked), but private groups require **3 or more**. Decision D2. |
| E03 All restrict each other | Done | `draw.test.js`, checklist §7 |
| E04 Too many restrictions | Done | same; see the "gives up" note above |
| E05 Leaves before draw | Partial | works (`group-members.js`); no test |
| E06 Leaves after draw | Partial | works but ignores rules (F46); no test |
| E07 All but one leave | Partial | `repair.js` cancels the group when fewer than 2 remain; no test |
| E08 Empty wishlist | Done | policy: 3 items required, draw blocked and names who is missing |
| E09 Duplicate invite | Partial | invite skips existing emails and join is idempotent; no test |
| E10 Invalid token | Partial | `join.js` answers 404; no test |
| E11 Network cut mid-draw | Partial | single transaction, so nothing partial is stored; no test |
| E12 Two simultaneous dropouts | Partial | group row lock; no test |
| E13 Organizer leaves | Partial | organizer cannot be removed, and cannot delete their account while running an unfinished group. There is no hand-over to another organizer. |
| E14 Reassignment impossible | **Missing** | there is no "impossible" case today because rules are not checked. Once F46 is fixed, the last valid draw must be kept and the organizer told. |

Algorithm testing (section 5.3): different sizes and restricted combinations, repeated runs and impossible cases are tested in `draw.test.js`. **Not covered:** reassignment after each possible withdrawal, repeated draw requests, and a large property run (the AWS plan asks for 10,000 groups).

## 5. AWS

(Your pasted text ended before the AWS section, so I used `docs/aws-plan.md` as the reference.)

| Item | Status | Note |
|---|---|---|
| Architecture and service justification | Partial | `docs/aws-plan.md` is a draft plan. No diagram, no final justification doc. |
| Infrastructure as code (CDK) | Missing | No `infra/` or `cdk/` folder. |
| Cognito sign-in | Missing | Built our own email-code login and JWT cookie. |
| API Gateway | Missing | |
| Lambda | Partial | Routes are plain serverless handlers behind one router (`api/_lib/router.js`), so porting is mostly an adapter. |
| DynamoDB | Missing | Uses Postgres (Supabase), SQL and `for update` locks. |
| S3 for proof images | Missing | Images are stored in the database. |
| SES email | Missing | Uses Resend. |
| EventBridge Scheduler | Missing | Uses a Vercel cron (`vercel.json`). |
| KMS, IAM least privilege | Missing | |
| CloudWatch and Budgets | Missing | |
| Amplify hosting, live URL | Missing | Hosted on Vercel. |
| Proof of the hard part (property and leak tests) | Missing | Plan Phase 17. |

**This is the critical path.** The hackathon rule is "built and hosted on AWS", and none of it exists yet. The date in your project notes is today, 2026-12-19. If that is the deadline, the AWS work outranks every other item in this report.

---

## What is missing or partial, in plain words

Effort: small = under half a day, medium = about a day, large = several days.

| # | Gap | Effort | Recommendation |
|---|---|---|---|
| 1 | **AWS build and hosting** (CDK, Cognito, DynamoDB, Lambda, S3, SES, Amplify, justification doc) | Large | **Do first.** It is a hard requirement. Keep the draw and repair logic as pure functions so they move over unchanged. |
| 2 | **Dropout repair ignores "must not match" rules** (F46, F47, E14) | Medium | **Yes.** It is the "hard part" and a visible hole. After removal, check A to B against the rules. If it breaks one, try a local fix (swap with another link); if nothing works, keep the old draw and tell the organizer. |
| 3 | **Tests that prove it** (T15, T16, T18, E06, E11, E12, repair, privacy leak, 10,000-draw property run) | Medium | **Yes.** The hackathon asks for proof, and today nothing automated covers privacy or repair. Plan Phase 17 already lists it. |
| 4 | **Audit log and draw history** (S12, F48) | Small to medium | **Yes.** One `audit_events` table (who, when, what, never who-gave-to-whom) plus a version number on each repair. Cheap and judges like it. |
| 5 | **Rate limiting is per instance** (S10) | Small on AWS | **Yes, on AWS.** API Gateway throttling plus a WAF rate rule replaces the in-memory limiter. |
| 6 | **Event description** (F09) | Small | Yes. |
| 7 | **Gift preferences / "about me"** (F27) | Small | Yes. One free-text field per person per group (likes, sizes, allergies, dislikes). |
| 8 | **Organizer-set dates and minimum budget** (F10, F11) | Small to medium | Optional. The fixed day-5 and day-7 timeline works. A "join by" date is the most useful part. |
| 9 | **Join confirmation and organizer alert** (F53) | Small | Yes. Two notifications, no new screens. |
| 10 | **Early warning when a rule makes the draw impossible** (F38) | Small | Yes. Reuse `makeAssignments` when a rule is added. |
| 11 | **Final check of the finished draw** (F32) | Small | Yes, together with item 3. One `verifyDraw()` function used by the draw, the repair and the tests. |
| 12 | **Organizer hand-over** (E13) | Medium | Optional. Document the current behaviour instead. |
| 13 | **Server-side session revoke** (F06) | Small | Skip; Cognito handles it on AWS. |

## Decisions for you

- **D1. Should a non-playing organizer see all pairings during the game?** It was added on purpose after the audit, but a strict reading of S04 ("a participant sees only their own assignment") and F44 may make a judge ask. Options: keep it and say why, or hide it until the reveal.
- **D2. Minimum group size.** Private groups need 3 people. The spec's E02 accepts 2 when neither excludes the other. I recommend keeping 3 and stating why in the doc.
- **D3. The single-loop draw.** I recommend keeping it, because it is what makes the quiet repair possible. Say so in the justification doc, including the "two triangles" trade-off.

---

## Extra request: product link with a social card on the wishlist

**Idea:** the person adds a product link to a wishlist item and the app shows its image, title and price next to it.

**What exists:** wishlist items already have an optional `url` (checked to be `http(s)`, max 500 characters). The Santa sees only an "Open link" text. No preview is fetched.

**Why it needs care.** A "social card" is built from the page's Open Graph tags (`og:image`, `og:title`, price). To read them, **our server must visit a web address a user typed**. That is where the risks are:

| Risk | What could go wrong |
|---|---|
| **SSRF** (server-side request forgery) | A user enters `http://169.254.169.254/...` or `http://localhost:9001/...` or an internal address, and our server fetches it for them. On AWS this can expose the cloud's own metadata and credentials. Tricks include short links that redirect inside the network, odd IP spellings (decimal, octal, IPv6), and DNS that answers a public address first and an internal one second ("rebinding"). |
| **Privacy: the Santa's browser** | If the card's image loads straight from the shop, the shop learns the Santa's IP, time and that someone looked. This weakens the "10-second peek" privacy. |
| **Privacy: the link itself** | Links can carry personal or affiliate tokens. The server fetch tells the shop that our app is interested. |
| **Resource abuse** | Huge pages, endless streams, image bombs, many requests per second. |
| **Untrusted content** | Titles with markup, an image URL like `javascript:`, an "image" that is not an image. |
| **Price trust** | The scraped price can be wrong or fake. It must not decide the budget check. |

**Safe design (what I would build):**

1. **Fetch only when the owner saves a link**, never when the Santa views. The Santa's browser never contacts a third-party site.
2. **Isolated fetcher** (on AWS: its own Lambda, no VPC access, an IAM role that can only write one S3 prefix, no secrets in its environment). A normal route only enqueues the job.
3. **Address rules:** `https` only (upgrade `http`), ports 443 and 80, no username in the URL. Resolve DNS ourselves, reject loopback, private, link-local (`169.254.x.x`), CGNAT, multicast and IPv6 local ranges, then **connect to the checked IP** so DNS cannot change between check and use. Re-check every redirect (at most 3).
4. **Limits:** 5-second timeout, read at most about 512 KB and stop after `</head>`, only `text/html`, no JavaScript executed, our own User-Agent. Rate limit: for example 10 previews per user per minute.
5. **Parse safely:** read `og:title`, `og:image`, and price from `og:price:amount` or product JSON-LD with a plain HTML parser. Store only text and numbers; React already escapes output. Limit title length.
6. **Re-host the image:** download it with the same address rules (2 MB max, magic-byte check, which the proof upload already has), re-encode to a small WebP and strip metadata, then store it in S3 (or the database for now). Serve it through our own authenticated route under the same rule as the wishlist (owner, or their Santa). The CSP `img-src 'self'` then stays as it is.
7. **Price is a hint only:** show "listed at about ₹X" with a note that it is from the shop; keep the owner's own price field as the budget check. Offer "use this price" as a button.
8. **Always degrade gracefully:** if the fetch fails, keep the plain link and let the person type the title. The preview is optional.
9. **Tell the user:** one line near the field: "We visit this link once to read its title and picture."

**What I would not do:** fetch from the browser (blocked by CORS anyway), proxy images live on every view, or send links to a third-party preview API (it leaks everyone's wishlist to that service).

**Effort:** medium (about 1 to 1.5 days): a migration (`preview_title`, `preview_image_key`, `preview_price`, `preview_status`, `fetched_at`), the guarded fetcher, a card component in the wishlist, peek and "everyone" views, and tests for the address rules. Do it **after** items 1 to 3, and build the fetcher as the AWS Lambda from the start so it is not written twice.

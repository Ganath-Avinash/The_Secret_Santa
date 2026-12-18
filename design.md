# The Secret Santa — Design System (`design.md`)

Source of truth for the UI. If the UI changes, update this file in the same commit.

## 0. Plan (landing page v0.1)
1. Stack: **Vite + React 18 + React Router**, plain CSS with design tokens (CSS variables). No Tailwind: seasonal theming maps 1:1 to variables and keeps the bundle small.
2. Landing page only (`/`). Spec pages exist as **placeholder routes** so CTAs never 404: `/auth`, `/options`, `/details`, `/group`, `/wishlist`, `/game`.
3. Layout follows the supplied reference (announcement bar → header → hero → trust row → cards → feature grid → split bands → newsletter → dark footer), re-branded for Secret Santa. Motion/interaction follows `eg.mp4`: soft scroll reveals, numbered step cards, and a **wax-sealed envelope that opens with confetti** to reveal a match.
4. No fabricated testimonials or user counts (not real yet). A FAQ replaces the "reviews" row.

## 1. Brand
- Name: **The Secret Santa** — "private gift draws with quiet dropout repair".
- Voice: warm, calm, plainspoken. Privacy and reassurance over hype.
- Logo: inline SVG gift mark + wordmark (Fraunces).

## 2. Tokens (`src/styles/tokens.css`)
Neutral/brand tokens (all themes):

| Token | Value | Use |
|---|---|---|
| `--cream` | `#faf7f0` | page background |
| `--paper` | `#fffdf8` | cards |
| `--kraft` | `#c9a779` | kraft accents, tags |
| `--ink` | `#2b2f24` | body text (contrast ≥ 12:1 on cream) |
| `--ink-soft` | `#5b6150` | secondary text (≥ 5.5:1) |
| `--line` | `#e4dcc9` | borders |

Seasonal tokens (set on `<html data-theme="…">`, default **winter**):

| Token | Winter | Spring | Summer | Autumn |
|---|---|---|---|---|
| `--brand` (olive/sage, buttons, footer) | `#4a5239` | `#4f6b45` | `#2f6b5e` | `#6b4a2c` |
| `--brand-ink` (hover) | `#394029` | `#3c5434` | `#23524a` | `#533820` |
| `--sage` (soft surface) | `#dfe5d2` | `#e3eed6` | `#d6ece6` | `#f0e1cc` |
| `--accent` (ribbon / highlights) | `#8a9a6a` | `#d98aa0` | `#e8a33d` | `#b5532a` |
| `--hero-wash` (gradient over hero photo) | cream | blush-cream | sun-cream | amber-cream |

Rules: text on `--brand` is always `#fffdf8`; focus ring `3px` `--accent` + offset 2px; every theme must keep body contrast ≥ 4.5:1.

## 3. Typography
- Headings: **Fraunces Variable** (self-hosted via `@fontsource-variable/fraunces`), weights 500–600; italic used for the "script" accent words (e.g. *Secret Santa*).
- Body/UI: **Inter Variable**.
- Scale (fluid, `clamp`): h1 `2.6→4.6rem`, h2 `1.9→2.8rem`, h3 `1.25rem`, body `1rem/1.65`, eyebrow `.75rem` uppercase, tracking `.14em`.

## 4. Spacing, shape, elevation
- Container max `1200px`, gutters `20px` (mobile) / `32px` (≥768).
- Section rhythm `clamp(56px, 8vw, 104px)` vertical.
- Radius: `--r-sm 8px`, `--r-md 14px`, `--r-lg 22px`, pill `999px`.
- Shadow: `--sh-1` soft card, `--sh-2` raised/hover. Cards use paper bg + 1px `--line`.

## 5. Components (`src/components/`)
`AnnouncementBar`, `Header` (sticky, desktop nav + mobile drawer, Esc/overlay close, `aria-expanded`), `Button` (primary / ghost / light), `Hero`, `TrustRow`, `HowItWorks` (numbered cards), `Roles` (O / O+P / P), `EnvelopeReveal` (interactive demo), `Features`, `SplitBand` (image + copy), `SeasonSwitcher`, `Faq` (native `<details>`), `Newsletter` (validated form), `Footer`, `Reveal` (IntersectionObserver fade-up, disabled under `prefers-reduced-motion`), `Logo`, `Icons`.

## 6. Landing sections (in order)
1. Announcement bar — "Free to organise · Private by design".
2. Header — Home, How it works, Roles, Features, Seasons, FAQ · Sign in · **Start a draw**.
3. Hero — `hero.webp` (wide photo, text on left over cream wash), H1 "Make every gift exchange quietly magical", CTAs *Start a draw* (`/auth?mode=signup`) and *See how it works* (`#how`), 4-item trust row.
4. How it works — 4 numbered cards: Create a group · Invite friends · Add wishlists · Draw & reveal.
5. Pick your role — Organizer (`O`), Organizer + Participant (`O+P`), Participant (`P`), with what each sees (pairings shown / hidden).
6. Find your match — wax-seal envelope; click/Enter/Space opens, confetti, shows a sample match. Replay button. Reduced-motion: no confetti, instant reveal.
7. Features grid — Quiet dropout repair, pairing rules, budget-tier random pools (10–20 people), 3–10 item wishlists, anonymous nudge, order proof & dates.
8. Split band A — "Quiet dropout repair" (`invites.webp`).
9. Split band B — "Wishlists that make it easy" (`wishlist.webp`).
10. Seasons — live theme switcher (Spring / Summer / Autumn / Winter), persisted in `localStorage`.
11. FAQ (6 items).
12. Newsletter — email validation (regex + inline `aria-live` error/success); no backend yet.
13. Footer — dark brand green, columns Product / Help / About / Contact, © line.

## 7. Responsiveness
Breakpoints: `640`, `900`, `1100`. Mobile-first. Hero stacks (photo becomes a banner above copy at <900). Cards: 1 col → 2 (≥640) → 3/4 (≥900/1100). Nav collapses into a drawer <900. Touch targets ≥ 44px.

## 8. Accessibility
Skip link, landmark roles, one `h1`, visible focus, `aria-expanded/controls` on menu, form labels + `aria-describedby` errors, `prefers-reduced-motion` honoured, meaningful `alt` text, decorative images `alt=""`.

## 9. Seasonal theme hooks
`<html data-theme="winter|spring|summer|autumn">`. Components must use tokens only (no hard-coded brand colours). Add a season = add one block in `tokens.css` + one entry in `src/data/seasons.js`. Authenticated pages later reuse the same switcher and the shared `Header`/`Footer`.

## 10. Routes & future pages
`/` landing · `/auth` · `/options` · `/details` · `/group` · `/wishlist` · `/game` (all placeholders via `PlaceholderPage`, one file per page in `src/pages/` when built). Layout (`Header`/`Footer`) is shared through `Layout`.

## 10a. Auth page (`/auth`, Phase 1)
Standalone split screen, **outside `Layout`** (no announcement bar, header or footer). Left pane (cream): pill **Back to home** button top-left, centred form column (max 420px) with step pill, Fraunces h1, tabs Sign in / Sign up (`--sage` track, `--brand` active), fields with 54px inputs and a soft accent focus halo. Step 2 shows the code as **six boxes** (Fraunces digits; one transparent `<input autocomplete="one-time-code">` overlays them so paste and SMS autofill work), resend with 30 s cooldown, "use a different email". Right pane (≥900px, 1.1fr): full-bleed `invites.webp` under a `--brand-ink` gradient, glass gift badge, display headline with italic *secret*, glass card with three bullets. Form fades up on load (disabled under reduced motion). Errors in `role="alert"`. Tokens only, so all four seasons work.

## 10b. Onboarding pages (Phase 2)
Both live inside `Layout` (header + footer) and `RequireAuth`.
- **`/options`** (Step 1 of 3): pill, h1 with first name, a sage "how it works" strip (4 numbered items; 1 col → 2 at 640 → 4 at 900), then three **radio cards** (`role="radiogroup"`, buttons with `role="radio"`): icon tile, kraft `O / O + P / P` tag, Fraunces title, blurb. Selected = brand border + soft ring + check badge. Continue saves the role (`PATCH /api/me`).
- **`/details`** (Step 2 of 3): single `.card` form. Name + optional mobile; participants (O+P, P) also get street, city, state, PIN (organizer-only gets no address, explained in the subtitle). Inline `.field-err` messages, `aria-invalid`. Back / Save and continue.
- Header: signed-in state shows first name + **Sign out** as a ghost pill (`.signout`, brand fill on hover).
- Redirect rule after sign in: no role → `/options`, otherwise `/group`.

## 10c. Groups (Phase 3)
All inside `Layout`, behind `RequireAuth needRole` (no role → `/options`).
- **`/group`** (Step 3 of 3): (1) *Create a private group* card for O / O+P (name, budget input + ₹ tier chips), (2) *Join a public group* for O+P / P: five tier cards (`.tier`: Fraunces amount, "x of 20 joined", `.meter` bar, Join / Open my group) and an "invite link or code" bar, (3) *My groups* grid of `.gcard` cards (tags: Public/Private, Organizer, status).
- **`/group/:id`**: breadcrumb, tags, h1, budget + count, a `.status-note` (sage; accent-tinted when there are enough people), organizer-only *Invite people* card (read-only invite link + Copy, textarea for emails → Send invites; result note lists invited / already / ignored / email failed), member list (`.mlist` rows: avatar, name, email only for the organizer, tags, Remove / Leave), Cancel group (danger ghost button).
- **`/join/:code`**: invite landing card (organizer name, budget, people so far, two reassurance bullets), Join button, clear errors with a link to fix (Details / Options).
- Tokens only; chips, tags and meters follow the pill / sage / brand palette so all seasons work.

## 10d. Wishlist (Phase 4)
- **`/wishlist`** (no query): group picker using `.gcard` cards. **`/wishlist?group=ID`**: editor with a status note (sage; accent when complete), one `.card.panel` per item (name, ₹ price, optional link, optional note, Remove), "Add another item" ghost button (max 10), Save. Errors sit under each field (`.field-err`, red border via aria-invalid) and use the shared validator so client and server agree.
- Group detail shows "Edit my wishlist" for participants while the group is open.

## 10e. Draw and reveal (Phase 5)
Group page, organizer: a *Draw names* card (readiness line, "Waiting on wishlists from: names", primary button with shuffle icon, disabled until ready). After the draw, participants see a `.reveal` card (brand border): pill "You are the Secret Santa for", large brand-colour name, their receiver's wishlist as `.mlist` rows with price tags and Open link. Nobody, including the organizer, sees who gives to whom. Wishlists stay editable until the group starts.

## 10f. Timeline (Phase 6)
Once names are drawn the group is *In play* and a **Day x of 7** card appears above the reveal: one line of guidance for the current phase (buying, delivery, ended) and a three-step `.tline` (Day 1 drawn, Day 5 buy by date, Day 7 delivered by date; reached steps use the sage fill). Wishlists lock at the draw. Public pools show a red note to anyone without a complete wishlist.

## 10g. Purchase proof (Phase 7)
Givers get a `PurchaseCard` while the group is running: *Mark as purchased* form (what, price at or under budget, dashed file input, live preview; photos are shrunk to 1280px JPEG in the browser), then a *Gift marked as bought* card with the proof image and Replace proof. Everyone sees "x of y gifts bought so far"; the organizer of a private group also sees a Bought tag and View proof link per member (never who gives to whom). Proof is stored in Postgres and served only through an authenticated endpoint.

## 10h. Notifications and peek (Phase 8)
- **Bell** in the header (circle, line icon, brand-coloured count badge, "9+" cap) links to **/notifications**: a list of `.mlist` rows, unread rows tinted with the accent, Open and Mark read links, "Mark all as read".
- **Peek**: the reveal card shows the receiver's name only. "Peek at wishlist" reveals the list for 10 seconds with a "Hiding in Ns" timer and a shrinking meter; the receiver gets an anonymous "Someone peeked at your wishlist" alert (max one per 10 minutes).
- Emails (same card style as invites) go out for the draw and the day-4 buy reminder; peeks stay in-app only.

## 10i. Chat and mini-tasks (Phase 9)
While a group is *In play*, each person sees up to two thread pairs (one as Santa, one as receiver):
- **Mini-tasks** card (`.chips` of six tasks; Santa side) or **Clues from your Santa** (receiver side): each row shows the task, status tag (Waiting / Done / Missed), the answer (Santa) or the clue (receiver).
- **Chat card**: scrolling `.chat` log, bubbles (`.bubble`: own = brand fill right-aligned, other = paper left-aligned, `.system` = dashed sage centred for dares), message input + Send, and an "Anonymous (on until the reveal)" checkbox shown disabled.
- **/task/:token**: one-card page for the emailed one-time link; answer field, then a "Clue unlocked" card.
Rules: 24 h per task, one open task at a time, 3 tasks max; a miss gives no clue and the Santa a private dare; the receiver only ever sees "Your Santa".

## 10j. Delivery and reveal (Phase 10)
- **Thank-yous** card: `.meter` progress bar ("7 of 12 gifts confirmed"), organizer sees names still pending, the receiver sees a one-line "I received my gift" form (thank-you text 2 to 300 chars), then their confirmation.
- **The big reveal** card (`.reveal`) once every receiver has confirmed: "Santa gave a gift to receiver" rows, your own rows tagged "You gave" / "You received".
- Chat after the reveal: names shown, the Anonymous checkbox reads "off after the reveal". Tasks are hidden once revealed.

## 10k. Organizer tools and hardening (Phase 11)
- **Organizer tools** card (private groups, before the reveal): explains dropout repair and offers a ghost "Cancel group" button with a confirm step.
- Members list in a running group: Remove (organizer) / Leave (self). The ring is repaired quietly: the leaver's Santa now gives to the leaver's receiver; both get a neutral notification; stale chat, tasks and proof for the broken links are cleared. Fewer than 2 players left cancels the group.
- Writes are limited per client (90 a minute, 429), and the site sends nosniff, frame-deny, referrer and permissions headers.

## 10l. Design and motion pass
- **Motion** lives in `src/styles/motion.css` with two curves (`--ease-out`, `--ease-in-out`). The hero enters once on load (staggered 80 ms) with a one-time sheen on the script line. Scroll reveals are a single 12 px rise on section heads and split bands only, never on every card. Hover motion is gated to real pointers: primary buttons lift 1px, cards 2px, band photos zoom 1.03 inside their frame, and nav underlines draw from the left. Buttons and chips press to 0.97. Route changes fade in for 220 ms. The final reveal list arrives row by row (70 ms stagger). Reduced motion keeps opacity fades only and never hides content.
- **How it works page** (`/how-it-works`): hero with table of contents, roles (can and cannot), the 7-day timeline (its line draws with scroll where `animation-timeline` is supported), step-by-step for organizers and players, the game mechanics, edge cases and `#privacy`.
- **Group page** is grouped into "You are giving", "You are receiving" and "The whole group" zones so each role sees its own job first.
- **Never** name a card class `reveal`: that is the scroll-reveal hook (opacity 0 until in view). The match, clue and final reveal cards use `.spotlight`.

## 11. Changelog
- 0.1.0 — Landing page, tokens, seasonal themes, placeholder routes.
- 0.2.0 — Phase 0 foundation (no UI change): `/api` serverless skeleton, migrations, `AuthProvider` stub, `src/lib/api.js` client.
- 0.3.0 — Phase 1: email-code sign in/up page, session cookie, protected routes, header sign-out.
- 0.3.1 — Auth page is now chrome-free split screen with Back to home, segmented code boxes.
- 0.4.0 — Phase 2: role selection, delivery details, Sign out pill, profile API.
- 0.4.2 — Removed the temporary developer login.
- 0.5.0 — Phase 3: groups, email invites + invite link, public budget pools, member management.
- 0.6.0 — Phase 4: per-group wishlist (3 to 10 items, price at or under the group budget, optional link and note).
- 0.7.0 — Phase 5: derangement draw (single shuffled ring, no self-draws), organizer-triggered, receiver-only access.
- 0.7.1 — API consolidated into one catch-all function (`api/[...route].js` + `api/_lib/router.js`, handlers in `api/_routes/`) because Vercel's free plan allows only 12 functions. New endpoints go in `_routes/` and the router map.
- 0.8.0 — Phase 6: 7-day timeline (buy by day 5, deliver by day 7), automatic public draws (full pool, or after the 48 h window with 10+ ready people; pools without enough ready people get another 24 h), daily cron at /api/cron-tick protected by CRON_SECRET.
- 0.9.0 — Phase 7: mark as purchased with proof upload (image validated server-side, giver and private-group organizer only, late flag after day 5).
- 1.0.0 — Phase 8: in-app notifications + bell, draw and day-4 reminder emails, 10-second wishlist peek with anonymous alert (wishlist no longer returned with the receiver).
- 1.1.0 — Phase 9: anonymous chat, email mini-tasks with one-time links, clues from the Santa's own details, missed-task dares via cron. Also: requests are limited to the DB pool size and time out after 12 s (503) because the Supabase pooler stalls when more queries queue than connections exist.
- 1.2.0 — Phase 10: delivery confirmation with thank-you (posted to the Santa in chat), group progress meter, exactly-once reveal when the last receiver confirms, reveal card, normal chat afterwards, reveal emails.
- 1.3.0 — Phase 11: quiet dropout repair mid-game, emergency cancellation, organizer tools card, write rate limit, security headers, README runbook and privacy notes.
- 1.4.2 — Top bar removed (promises moved to footer), envelope letter now slides out from behind the pocket in sequence, colour customiser (palette plus high contrast) replaces seasons, animated FAQ, hero clipping fixed with sheen on hover.
- 1.4.1 — Organizer-only accounts can see all pairings while the group runs (O + P and players cannot).
- 1.4.0 — Design pass: landing copy matches what the app does, How it works guide page, motion layer, header My groups link, grouped group page, invisible match card fixed (class clash), accessibility fixes.

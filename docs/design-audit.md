# Design, UX and accessibility audit

December 2026, branch `feat/design-polish`. This report covers the public site, the in-app pages and all three roles. The security and logic audit is in [security-audit.md](security-audit.md).

## How it was run
1. **Design critique** (Nielsen heuristics, UX laws and content truth) of every landing section, the auth pages, onboarding, groups, the group page, wishlist and notifications.
2. **Taste and motion pass** (design-taste-frontend and animate skills): one motion system, hover gated to real pointers, one hero entrance, no fade-in on every card, reduced motion respected.
3. **The new How it works page.**
4. **End-to-end click-through** in a real browser as a Participant, an Organizer and an Organizer + Participant on a seeded running group.
5. **Accessibility audit** (WCAG 2.2 AA) last: in-page checks for names, labels, alt text, heading order, contrast and target size on 8 routes, plus keyboard, skip-link and 375 px mobile checks.

## Findings and fixes

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | Critical (live since Phase 5) | The "You are the Secret Santa for…" card, the clue card and the final reveal card were **invisible**. Their class `reveal` was also the scroll-reveal hook, which starts at opacity 0 and never got its `.in` class. Players could not see their receiver, the address or Peek. | Renamed the class to `.spotlight` and added a rule in design.md. |
| 2 | High (trust) | The landing page promised features the app does not have: pairing restrictions, "organizer sees pairings", a 15-second nudge, budget-matched suggestions, a newsletter that stored nothing, and an FAQ that mentioned passwords. | Rewrote Features, Roles, SplitBands, Hero, FAQ and HowItWorks to match the app. Replaced the fake newsletter with a closing call to action. |
| 3 | High (H6, H10) | There was no detailed guide, and "How it works" was only a landing anchor. | New `/how-it-works` page with roles, the 7 days, steps per role, game mechanics, edge cases and privacy. It is linked from the nav, the footer, the landing page and the groups page. |
| 4 | Moderate (Hick's Law) | The nav had 6 items, including Seasons, and the footer linked to a Games placeholder. | Nav trimmed to 5, Games removed, Privacy points to the guide. |
| 5 | Moderate (H3, H6) | Signed-in users had no clear way back to their groups, and the groups page showed "Step 3 of 3" forever. | A "My groups" button in the header and drawer. The groups page shows your role with Change role, Edit address and How it works links. |
| 6 | Moderate (proximity) | The group page mixed giving, receiving and group cards in one stream. | Three labelled zones: You are giving, You are receiving, The whole group. |
| 7 | Moderate (empty state) | New users saw an empty "My groups" block at the bottom of the page. | Your groups now come first. A new user gets a one-line hint that fits their role instead. |
| 8 | Moderate (mobile) | When signed in on phones, the header overflowed: Sign out wrapped and the menu button was cut off. | Sign out moves into the drawer below 1100 px. |
| 9 | AA 1.4.3 | Some small labels (timeline dates and zone headings) used kraft-brown text at 3.2:1 contrast. | Switched to `--ink-soft`, which passes 4.5:1. |
| 10 | A 1.3.1 | Footer column titles were `h4` directly after `h2` sections. | Changed them to `h2` with the same look. |
| 11 | AA 2.5.8 | Footer links were 17 px tall. | Padded them to at least 24 px. |
| 12 | AA 2.4.11 | The sticky header could cover focused or anchored content. | `scroll-padding-top: 88px`. |
| 13 | Motion | `.chip` used `transition: all`, card hover lifted on touch devices, and the stock ease curves felt flat. | Named the transition properties, gated hover to `(hover:hover) and (pointer:fine)`, and switched to strong ease-out curves. |

## Motion system (what was added)
- The hero enters once on load. The four lines rise in sequence 80 ms apart, the photo settles from 1.04, and the script line catches one sheen.
- Scroll reveal is a single 12 px rise on section heads and split bands. Cards do not fade in one by one.
- On hover, primary buttons lift 1px, cards lift 2px, band photos zoom 1.03 inside their frame, and nav underlines draw in. Every button and chip presses to 0.97.
- The header gains a soft shadow after you scroll. Route changes fade in for 220 ms.
- The final reveal list arrives row by row, and the address box rises in.
- On the How it works page, the timeline line draws as you scroll. This needs a browser with scroll-driven animations; in other browsers it shows as a static line.
- Reduced motion: no movement, only short fades. Content is never left hidden.

## Checked and passing
- Every image has alt text. Every button and link has a name, and every field has a label. There is one `h1` per page, and the skip link is the first Tab stop with a visible focus ring.
- Contrast is AA on the landing page, the guide, groups, the group page (all roles), wishlist, notifications and details. The Options page was flagged, but that was a checker error with `color-mix` backgrounds; a visual check confirmed it passes.
- Roles click-through: the Participant sees the match, address, peek, buy, tasks, chat and thank-you. The Organizer sees the timeline, purchase count, thank-you progress with names, organizer tools and remove, and no pairings.
- Unit tests (37) and the production build pass.

## Known limits
- The automated axe library could not be loaded in this environment, so the checks were custom in-page scripts plus manual review. Running axe or Lighthouse once on the deployed site is still worth doing.
- No screen-reader pass was recorded (no VoiceOver or NVDA was available here).
- The scroll-drawn timeline is progressive. Firefox shows a static line.

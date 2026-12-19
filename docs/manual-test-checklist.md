# Manual test: the core Secret Santa flow

Run this locally first. It needs no AWS and takes about 15 minutes. Deploy only once every box is ticked. The same list can be re-run against the deployed site afterwards, changing only the address and how you read sign-in codes (see "Deployed run").

## Setup (once)

1. In `.env.local` leave `RESEND_API_KEY` **empty**. Sign-in codes then print in the API terminal and no real email is sent.
2. Start everything: `npm run dev:local` (API on :3001, app on :5173). Close any other `npm run dev` first.
3. Open **four separate browser profiles** (or two browsers with a normal and a private window each). Plain tabs and two private windows of the same browser share a login, so they don't work. Call them **Org, A, B, C**.
4. Use made-up emails: `org@example.test`, `a@example.test`, `b@example.test`, `c@example.test`.
5. To get a sign-in code: request it in the browser, then read the line `[mail:dev] to=... Your Secret Santa code: 123456` in the terminal.

## 1. Organiser creates the event (profile Org)

- [ ] Go to `http://localhost:5173/auth?mode=signup`, enter name and `org@example.test`, press **Email me a code**.
- [ ] Type the code from the terminal. You land on the role page.
- [ ] Choose **Organizer + Participant** and press Continue.
- [ ] Fill the delivery details (street, city, state, 6-digit PIN) and press Save and continue.
- [ ] On **Your groups** enter a group name, press the **₹500** chip (budget box shows 500), press **Create group**.
- [ ] The group page opens, shows "Budget up to ₹500 per gift" and an **Invite link**. Copy the link.

## 2. Participants join (profiles A, B, C)

Repeat for each of A, B, C:

- [ ] Sign up with their own email and name, choose role **Participant**, add an address.
- [ ] Paste the invite link in the address bar. The page says "Join <group>" and shows the budget.
- [ ] Press **Join this group**. The group page opens.
- [ ] In Org's window, refresh: the member list grows and shows "4 joined" at the end.

Edge cases:
- [ ] Open the invite link in a logged-out profile: you are asked to sign in and returned to the join page afterwards.
- [ ] As Org, try **Draw names** now. It is disabled and says it is waiting on wishlists.

## 3. Budget

- [ ] Create a second throwaway group with budget **₹1000** (chip). The group page says "up to ₹1000", and its wishlist page says "each ₹1000 or less".
- [ ] Try a budget of `10` or `99999`: you get "Budget must be a whole number between ₹50 and ₹50,000."
- [ ] Cancel the throwaway group (Organizer tools, **Cancel group**).

## 4. Private wishlists (all four profiles)

For each person open **Edit my wishlist**:

- [ ] Enter 3 items with names and prices ₹500 or less.
- [ ] Add an item priced ₹600: Save is rejected with a message about the budget. Fix or remove it.
- [ ] Save with only 2 items: it saves but says "3 needed". The person is not "complete".
- [ ] Add the third item: "Your wishlist is complete".
- [ ] Privacy: A's wishlist is not visible to B or C anywhere before the draw (Group rules → "Only a person's Secret Santa" is the default).
- [ ] As Org leave one person at 2 items: **Draw names** stays disabled and names them. Then complete it.

## 5. Draw (profile Org)

- [ ] **Draw names** is enabled and says everyone has a complete wishlist.
- [ ] Press it and confirm the dialog. The group shows **In play** and "Day 1 of 7".

## 6. Each person sees only their receiver

In each of the four profiles, open the group:

- [ ] A "You are the Secret Santa for ..." card shows **one** name and that person's address.
- [ ] Write down the four pairs (giver → receiver).
- [ ] Nobody is assigned to themselves.
- [ ] Every person is a receiver exactly once and a giver exactly once (a closed ring, e.g. Org→A→C→B→Org).
- [ ] No page shows who gives to *you*: the "You are receiving" chat says "Chat with your Santa".
- [ ] Members list shows no pairings.
- [ ] Privacy at the API level: in profile A, open `http://localhost:5173/api/receiver?groupId=<group id from the address bar>`. The response names only A's receiver. Nothing in it names anyone's Santa.
- [ ] **Peek at wishlist** shows the receiver's wishlist for 10 seconds, then hides.
- [ ] Draw again is impossible: Draw names is gone and the group cannot be redrawn.

## 7. Impossible-draw guard (optional, 2 minutes)

Use a fresh 3-person group before drawing: as Org add rules (Group rules → Must not draw each other) so one person is excluded from both others, then press Draw names. Expect "No draw is possible with the current rules." in the Draw card, and the group stays open.

## 8. Dropout and reassignment (Phase 13)

Use a running group of at least 5 people (Org plays too) where the organizer set one "must not draw each other" rule between two players, P and Q.

- [ ] Note who each person gives to (only the organizer view or each own screen; do not share).
- [ ] Remove a player X from the group page. Only X's Santa and X's receiver get a "match changed" notification; nobody else's match changes.
- [ ] If X sat between P and Q, P and Q are **not** paired with each other afterwards (the rule still holds).
- [ ] Remove players until no valid pairing is possible under the rule: the removal is refused with "Nobody can be re-paired…", the draw is unchanged, and the organizer gets a notification.
- [ ] Remove down to 2 players: the group is cancelled and everyone is told.
- [ ] In the Group rules box, add a rule that makes the draw impossible with the people so far: a red warning appears right away.
- [ ] Create a group with a description: it shows on the join page and the group page. Add an "About me" on the wishlist page: the Santa sees it when peeking.
- [ ] Join a group: you get a "You joined" notification and the organizer gets a "joined" notification.

## If something fails

Note the step number, what you expected, what you saw, and the API terminal output at that moment, and send them over. Do not retry the draw to "see if it changes": the draw is final by design.

## Deployed run (later)

Same steps against the deployed address. The only differences: sign-in codes arrive by real email (so use four mailboxes you can read), and the invite link uses the deployed address. Check the health address `/api/health` returns `{"ok":true,...}` first.

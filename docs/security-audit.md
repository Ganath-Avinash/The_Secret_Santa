# Security, bug and logic audit

Scope: the whole API (`api/`), session and email flows, group lifecycle (draw, chat, tasks, delivery, reveal, dropout repair), and the headers the site ships with. Method: line-by-line read of every route, targeted end-to-end checks against the real database, and the security-review skill on the final diff.

## Fixed in this audit

| # | Finding | Severity | Fix |
|---|---|---|---|
| 1 | **Santa could not see where to send the gift.** Addresses were collected but never shown. | High (logic) | `/api/receiver` returns the receiver's address and phone to their Santa only, and only while the group is in play. Hidden once the group is revealed or cancelled. |
| 2 | **Sign-in code attempts could be raced.** Attempts were counted after the code was compared, so parallel guesses could exceed the 5-try limit. | Medium | The attempt is now counted first in one atomic `UPDATE ... WHERE attempts < 5`. A test fires 12 parallel guesses; at most 5 are evaluated. |
| 3 | **No cross-site write protection beyond the cookie's SameSite flag.** | Medium | Browser writes must come from our own origin (or `APP_URL`, or localhost in development). Cross-site writes get 403. |
| 4 | **A group could get stuck forever** if the last person who had not said thank-you left the game (the reveal condition was never re-checked). | Medium (logic) | After a dropout repair the reveal is re-checked and fires if everyone left has confirmed. |
| 5 | **A group could stay unrevealed indefinitely** if a receiver never confirmed. | Medium (logic) | The daily job reveals groups that have been running 14 days. |
| 6 | **Missing browser hardening headers.** | Low | Added Content-Security-Policy, HSTS, plus the earlier nosniff, frame-deny, referrer and permissions headers. |

Previously fixed in Phases 9 to 11 and re-verified: database stall protection (requests queue to the pool size and time out with 503 after 12 s), per-client write rate limit, one-time task links (hashed, receiver-only), anonymity of chat payloads (no giver ids), proof images only to the giver or private-group organizer, magic-byte image checks, and escaped HTML in emails.

## Checked and found sound

- **Authorization:** every route resolves the user from the signed session cookie. Group, thread, proof and reveal reads answer one 404 for "missing" and "not yours", so ids cannot be probed.
- **SQL:** all queries are parameterised; the single `sql.unsafe` call uses a constant string.
- **XSS:** React escapes all output; there is no `dangerouslySetInnerHTML`. Wishlist links must be `http(s)`. Notification links are rendered as plain anchors from server-written text.
- **Sessions:** HttpOnly, SameSite=Lax, Secure in production, 14-day signed JWT. Sign-in codes are HMAC-hashed, single use, 10-minute expiry.
- **Secrets:** none in the repository; `.env.local` is gitignored.

## Known limits (accepted, documented)

- The write rate limiter and the sign-in request limit are per server instance. They stop casual abuse, not a distributed attack. A shared store (for example Upstash Redis) would harden this.
- The CSP allows inline scripts because the page sets the saved theme before first paint. Moving that into a hashed script would allow a stricter policy.
- Proof images live in the database. Moving them to object storage would cut database size; access control would stay the same.
- A Santa can see a peeked wishlist for 10 seconds by design; the timer is enforced in the page, and the receiver is alerted either way.

## Update: organizer-only pairing view
Requested after the audit. An organizer who is **not** a player can now read the pairings while the group runs (`GET /api/reveal`), because they hold no match of their own to spoil. An organizer who also plays (O + P) and every player still get 404 until the reveal. The check is in the SQL itself (`not exists … is_participant`), so it cannot be bypassed from the UI. Tested: organizer-only 200, player 404, organizer + participant 404.

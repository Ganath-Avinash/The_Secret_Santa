# backend/ (Phase 16): the API as Lambda handlers on DynamoDB

Pure rules are shared with the browser code in `../src/lib` (`draw.js`, `wishlist.js`, `groups.js`, `roles.js`). Nothing here imports the old `api/` routes except `api/_lib/profile.js` (pure validation).

| Piece | Where |
|---|---|
| Store interface (get, put, delete, query, queryIndex, transact with version check) | `src/store/` (`dynamo.js` real, `memory.js` for tests) |
| Key shapes | `src/store/keys.js` (matches docs/aws-architecture.md section 4) |
| Rules and data operations | `src/domain/` |
| `api` Lambda (everyday routes, cannot write pairings) | `src/handlers/api.js` |
| `draw` Lambda (draw + dropout repair, the only role that writes pairings) | `src/handlers/draw.js` |

## Done in this slice (16a)
me/profile, create group, my groups, group view, join by link, wishlist (with "about me"), rules (with live warning), settings, remove/leave before the draw, **draw** (one all-or-nothing transaction with a version check), **dropout repair** (rules re-applied, verified, nothing changes if impossible), my receiver, audit log (never holds pairings).

## Done in 16b-1
Email through **Resend** (`src/mail.js`: key read from SSM Parameter Store once per cold start, POST to api.resend.com; with no `MAIL_PROVIDER` it only records, for tests), in-app notifications (`GET/POST /api/notifications`), join confirmation and organizer alert, invite by email (`POST /api/group-members`), and notifications from draw and repair.

## Still to port
chat, tasks and clues, purchases and receipt photos (S3 presigned URLs), delivery and reveal, late joiners, peek, everyone-can-see wishlists, account export and delete, and the scheduler Lambda (reminders, timeline, task expiry, 14-day reveal). Bundling for the CDK stack is already done by `infra/` (it picks up `src/handlers` automatically).

## Front-end changes needed later (Phase 18)
- Sign in with Cognito instead of the email-code screens; send the token as `Authorization`.
- Draw and removal-after-draw call `POST /api/groups/{id}/draw` and `POST /api/groups/{id}/repair` (body `{ userId }`), because only the draw function may write pairings.
- Members in the group view are identified by user id (the old member row ids no longer exist), and rules use user ids.

## Tests
`npx vitest run backend` from the project root. They run on an in-memory store with the same semantics, so no AWS account is needed.

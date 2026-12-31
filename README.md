# The Secret Santa

[![CI](https://github.com/Ganath-Avinash/The_Secret_Santa/actions/workflows/ci.yml/badge.svg)](https://github.com/Ganath-Avinash/The_Secret_Santa/actions/workflows/ci.yml)

**Secret Santa, Sorted.** Run a Christmas gift exchange for friends in different cities. Set a budget, let people share a wishlist privately, and tell each person who they drew.

> **The hard part:** making a valid draw when some pairs are off-limits, then handling a late dropout without revealing the assignments.

`Amplify Hosting` `Cognito` `API Gateway` `Lambda` `DynamoDB` `S3` `EventBridge Scheduler` `CloudWatch and X-Ray` `AWS CDK`

| | |
|---|---|
| Live demo | https://secretsantasorted.vercel.app |
| Source | https://github.com/Ganath-Avinash/The_Secret_Santa |
| Architecture | [docs/aws-architecture.svg](docs/aws-architecture.svg), [docs/aws-architecture.md](docs/aws-architecture.md) |
| Why each AWS service | [docs/justification-and-demo.md](docs/justification-and-demo.md) |



## Links:

Vercel Deployed: https://secretsantasorted.vercel.app/  -- <b>(Reliable & Fully tested)</b> <br>
AWS Deployed (Amplify) : https://secretsanta.amplify.app/ -- <b>(Not fully tested)</b> <br>
<br>
Demo Video (YouTube) : https://youtu.be/F1tP_QkXBdM <br>
Drive Link (All Docs & Video too) : https://drive.google.com/drive/folders/1uzP1HvMuKDsMPoqEkgKcEordFcNUrklR?usp=sharing

## Screenshots

Taken from a live working link.

| | |
|---|---|
| <img width="1877" height="928" alt="image" src="https://github.com/user-attachments/assets/374c541e-b50e-44b6-9182-885e12df1c2f" />
 | <img width="1900" height="1076" alt="image" src="https://github.com/user-attachments/assets/93c756c9-40c0-4395-99d6-98fbc5c751c5" />
 
## Contents

1. [The problem and why it is hard](#1-the-problem-and-why-it-is-hard)
2. [How we solve the hard part](#2-how-we-solve-the-hard-part)
3. [What the product does](#3-what-the-product-does)
4. [How it works](#4-how-it-works)
5. [What is used](#5-what-is-used)
6. [AWS architecture and what replaces what](#6-aws-architecture-and-what-replaces-what)
7. [Project status, stated plainly](#7-project-status-stated-plainly)
8. [Run it on your own machine](#8-run-it-on-your-own-machine)
9. [Deploy to AWS](#9-deploy-to-aws)
10. [Repository layout](#10-repository-layout)
11. [Testing and proofs](#11-testing-and-proofs)
12. [Security and privacy](#12-security-and-privacy)
13. [How it started and how we built it](#13-how-it-started-and-how-we-built-it)
14. [Documentation index](#14-documentation-index)

---

## 1. The problem and why it is hard

**Problem statement.** Friends who live in different cities want to run a Secret Santa. They need a way to set one gift budget, let every person share a wishlist privately, and tell each person who they drew, without a group chat, a spreadsheet, or one trusted person who knows everything.

A Secret Santa app has exactly one secret that must never leak: **who gives to whom**. Three requirements make that hard at the same time.

| # | Requirement | Why it is hard |
|---|---|---|
| 1 | A **valid draw** when some pairs are off-limits | Nobody may draw themselves, every person must give once and receive once, and the organizer can forbid pairs (partners, flatmates, last year's match). A plain shuffle can fail, and an honest "impossible" must be reported only when it truly is impossible. |
| 2 | A **late dropout** after the draw | Someone leaves after everyone has been told who they drew. The fix must change as few pairings as possible, respect the same off-limits rules, and must not tell anyone who else was affected. |
| 3 | **No leaks** | The pairing must not reach other players, the organizer of a group they play in, or our own logs. Code alone is a weak guarantee; one bug in one route leaks everything. |

## 2. How we solve the hard part

The logic lives in one small, pure, heavily tested module, [`src/lib/draw.js`](src/lib/draw.js). The same file runs in the Vercel version and inside the AWS Lambda.

**A valid draw under exclusions.** The draw is a single loop of people: each person gives to the next and receives from the previous. A loop is one-to-one by construction and nobody draws themselves. The code first tries random shuffles. If the organizer's rules rule those out, it runs a randomised depth-first search for a loop that avoids every forbidden pair, with a step budget so it always ends. Before anything is saved, `verifyDraw` re-checks the result from scratch (everyone gives once, receives once, no self, no forbidden pair). If no loop exists, the organizer is told it is impossible and nothing is written.

**Quiet dropout repair.** Because the draw is one loop, removing a person leaves a gap that can be closed by pointing the leaver's Santa at the leaver's receiver. Only those two people see any change. `repairRing` closes the gap, re-applies the exclusion rules, and `verifyDraw` checks the outcome. If there is no valid repair, **nothing is changed** and the organizer is told.

**No leaks, enforced by the platform and not only by code.** On AWS the privacy rule is a permissions rule:

- Pairings live in their **own DynamoDB table**, separate from everything players can touch.
- Three Lambda functions have three IAM roles. **Only the `draw` role may write pairings.** The everyday `api` role may do a single-item `GetItem` on a pairing, keyed by the caller's own identity from the verified token. It has no Query, no Scan, and no write.
- The draw is **one DynamoDB transaction with a version check**, so two organizers clicking at once cannot produce a half draw.
- The audit table records that a draw or repair happened, never the pairings. Logs carry no pairing data.

For a leak to happen, the application code and the IAM policy would both have to be wrong at once.

**Proofs, not claims.** [`backend/test/proofs.test.js`](backend/test/proofs.test.js) runs 10,000 random groups with random exclusion rules and checks every draw is valid; checks by brute force on small groups that the app says "impossible" only when no valid loop exists; and checks that after any single dropout the result is valid for everyone remaining and most pairs are unchanged. Infrastructure tests in [`infra/test`](infra/test) assert the IAM wall around the pairings table.

## 3. What the product does

- **Three roles.** Organizer (runs the group and, since they are not playing, can see every pairing), Organizer and Participant (runs and plays, own match stays secret), Participant (plays in a friend's group or a public pool).
- **Groups.** Private groups by invite link or email (3 to 30 people, one budget), or public pools at 100, 250, 500, 1,000 and 2,000 rupees that draw at 20 people, or after 48 hours with at least 10.
- **Organizer tools.** Exclusion rules, run the draw again, late joiners, wishlist visibility, cancel the group.
- **Wishlists.** 3 to 10 items per person per group, each priced within the budget, with an optional "about me" for sizes, allergies and dislikes. Items can carry a product link.
- **The draw.** Each Santa sees only their receiver, a 10-second peek at the receiver's wishlist (the receiver gets an anonymous "someone peeked" alert), and the delivery address, only while gifts are in play.
- **The week.** Buy by day 5 with a receipt photo, deliver by day 7, day-4 reminders, anonymous chat between Santa and receiver, mini-tasks that unlock clues, playful dares.
- **The reveal.** Each receiver confirms delivery and says thank you; when the last one does (or 14 days after the draw), everyone learns who their Santa was.
- **When plans change.** Quiet dropout repair and emergency cancellation.
- **Trust pages.** Privacy policy, terms, and an account page with data export and account deletion.

A full user guide is built into the app at `/how-it-works`.

## 4. How it works

### The journey

```
Sign in (email code)  ->  Pick a role  ->  Add delivery details
        |
Organizer creates a group (budget, rules)  --invite link or email-->  People join
        |
Everyone adds a 3 to 10 item wishlist within the budget
        |
Draw (only after every participant has a complete wishlist)
        |
Each person sees ONLY their receiver  ->  buy, upload receipt, deliver, chat, tasks
        |
Receivers confirm and say thank you  ->  full reveal
```

### The request path on AWS

Browser (React single-page app) to Amplify Hosting and CloudFront for the site; to **API Gateway** for `/api/*`, which verifies the **Cognito** token **before any of our code runs**; then to one of three **Lambda** functions, which read and write **DynamoDB** and **S3** and send mail through Resend. **EventBridge Scheduler** runs the timed jobs.

### Passwordless sign-in

There are no passwords to store or leak. The user enters an email, receives a 6-digit code, and enters it. On AWS this is Cognito's custom authentication flow: three small Lambda functions create and check the code, and the code is emailed through Resend. Cognito then issues the tokens API Gateway checks.

## 5. What is used

| Layer | Current production demo | AWS target (built in `backend/` and `infra/`) |
|---|---|---|
| Front end | React 19, React Router 7, Vite 8, plain CSS with design tokens | Same code, hosted on Amplify Hosting behind CloudFront |
| API | Vercel serverless function (single catch-all router in `api/`) | API Gateway HTTP API in front of three Lambda functions (`backend/`) |
| Database | PostgreSQL on Supabase (`db/migrations/`) | DynamoDB: `santa`, `pairings`, `audit` tables |
| Sign-in | Email code, own session cookie (`jose`) | Cognito User Pool, custom auth challenge Lambdas |
| Email | Resend | Resend, API key stored in SSM Parameter Store |
| File storage | Database | Private S3 bucket and presigned URLs |
| Timed jobs | Vercel cron, daily | EventBridge Scheduler |
| Observability | Vercel logs | CloudWatch Logs, alarm, X-Ray traces |
| Infrastructure | Vercel dashboard | AWS CDK (`infra/`), one command to deploy or destroy |
| Tests | Vitest | Vitest, including an in-memory store with DynamoDB semantics and CDK assertions |

Language: JavaScript (ES modules) end to end, Node.js 22 on Lambda.

## 6. AWS architecture and what replaces what

![Architecture diagram](docs/aws-architecture.svg)

Region for everything: `ap-south-1` (Mumbai). Full per-service reasoning, with the alternative we rejected for each, is in [docs/aws-architecture.md](docs/aws-architecture.md) and [docs/justification-and-demo.md](docs/justification-and-demo.md).

| AWS service | Job | Replaces (in the current demo) | Why this and not the alternative |
|---|---|---|---|
| **Amplify Hosting** with CloudFront | Serves the React build over HTTPS from a CDN, deploys from GitHub | Vercel static hosting | No server to run, per-branch previews. Hand-built S3 plus CloudFront is the same thing with more setup. |
| **Cognito User Pool** | Sign-up, email-code sign-in, token issue, attempt limits | Our own code hashing and session logic | We should not hand-roll security-sensitive code. API Gateway verifies Cognito tokens without any code of ours. |
| **API Gateway (HTTP API)** | Public front door, JWT authorizer, throttling | The Vercel router and our in-memory rate limiter | Unauthenticated calls cost nothing and never reach Lambda. Cheaper than REST API; throttling is enough without paid WAF. |
| **Lambda (3 functions)** | `api` for everyday routes, `draw` for draw and repair, `scheduler` for timed jobs | The Vercel function | Pay per call, scales to zero. Splitting by function is what lets IAM enforce the privacy rule. |
| **DynamoDB (3 tables)** | `santa` (users, groups, members, rules, wishlists, notifications), `pairings`, `audit` | Postgres on Supabase | Serverless and pay per request. Transactions make the draw all or nothing, a `version` field gives optimistic locking. Separate tables let IAM wall off pairings. Postgres on AWS would need a VPC and an always-on bill. |
| **S3 (private)** | Receipt photos and card images, presigned URLs only | Images stored in the database | Block Public Access on; access only through short-lived links created after the Lambda checks who is asking. |
| **EventBridge Scheduler** | Day-4 reminders, deadlines, task expiry, 14-day reveal | Vercel cron | Runs with no traffic and retries on failure. |
| **SSM Parameter Store** | Holds the Resend API key as a SecureString | Environment variable | Keeps the key out of code and Git; one parameter readable by only the Lambdas that send mail. |
| **CloudWatch Logs and X-Ray** | Logs, a failure alarm, request traces | Vercel logs | Evidence the draw ran and where time went. Logs never contain pairings. |
| **IAM (least privilege)** | One role per Lambda | Application-level checks only | The technical backbone of the privacy claim. |
| **AWS CDK** | The whole stack as code | Manual dashboard setup | Repeatable, reviewable, `cdk destroy` removes everything. |

Resend stays outside AWS on purpose: the sending domain is already verified there, which avoids the SES sandbox and production-access wait.

**Dropped on purpose:** WAF (paid, throttling is enough), customer-managed KMS keys (paid, AWS-owned encryption at rest is free), VPC and NAT (not needed with DynamoDB and S3). The design bills per request and idles near zero.

### The deployed demo today: Vercel and Supabase

This is what is live at the link above. The AWS design in this section is the target that replaces each part of it.

![Current Vercel and Supabase architecture](docs/vercel-architecture.svg)

| Component | Job | Why we chose it | What AWS replaces it with, and why |
|---|---|---|---|
| **Vercel static hosting** | Serves the React build from a CDN | Deploys from every push to GitHub with preview links, no server to run | Amplify Hosting with CloudFront. Same idea, on the same cloud as the rest of the stack. |
| **Vercel Function (`/api`)** | One router for sign-in, groups, wishlists, the draw and dropout repair, and the link-preview fetch | One small deployable unit, fast to iterate on while the product was being shaped | API Gateway plus three Lambdas. Splitting the draw into its own function lets IAM enforce that only that role writes pairings. |
| **Supabase Postgres** | Every table, including pairings and receipt photos. Row level security is on with no public policies, so the public key sees nothing | Relational data and real transactions make the draw all or nothing, and it was quick to stand up | DynamoDB with separate `santa`, `pairings` and `audit` tables, and S3 for photos. Pay per request, no database server, and IAM can wall off pairings. |
| **Own sign-in (email code, session cookie)** | Sends a six-digit code and issues a signed session cookie | Simple, and it worked without any external identity service | Cognito User Pool. Security-sensitive sign-in code should be a managed service, not ours. |
| **Resend** | Sign-in codes, reminders and invites | Domain already verified, reliable delivery | Stays. It avoids the SES sandbox wait; its key moves to SSM Parameter Store. |
| **Link preview fetch** | Builds the product card on save, from public addresses only with size and time caps | Keeps the viewer's browser from ever contacting the shop | Same code in the `api` Lambda, switched on with `LINK_PREVIEWS=on`, behind API Gateway throttling. |
| **Vercel Cron** | Daily job: draws ready pools, reminders, missed tasks, reveals | Built in, free on the plan we use | EventBridge Scheduler. It runs hourly, retries on failure and needs no web request to trigger it. |
| **Vercel logs** | Function output | Included | CloudWatch Logs, an alarm and X-Ray traces, which show when the draw ran and where time went. |

## 7. Project status, stated plainly

- **The full product works today** on the Vercel and Supabase stack: https://secretsantasorted.vercel.app
- **The AWS backend is built and proven in tests.** The handlers in [`backend/`](backend) are written against a store interface with a real DynamoDB implementation and an in-memory twin used by the tests. The draw, dropout repair, groups, wishlists, rules, notifications and email invites are ported, and the proofs in section 2 pass.
- **The AWS infrastructure is defined as code** in [`infra/`](infra) and covered by assertion tests. Deploy steps are in [docs/deploy-runbook.md](docs/deploy-runbook.md).
- **Still to port to Lambda:** chat, tasks and clues, purchases with receipt photos, delivery and reveal, the peek, account export and delete, and the scheduler logic. They are listed in [backend/README.md](backend/README.md).

## 8. Run it on your own machine

**You need:** Node.js 22 or newer, Git, and a PostgreSQL database (a free [Supabase](https://supabase.com) or [Neon](https://neon.tech) project works). No AWS account is needed for local use.

```powershell
git clone https://github.com/Ganath-Avinash/The_Secret_Santa.git
cd The_Secret_Santa
npm install
```

Create a file named `.env.local` in the project root:

```
DATABASE_URL=postgres://user:password@host:5432/dbname
SESSION_SECRET=any-long-random-string
APP_URL=http://localhost:5173
RESEND_API_KEY=
MAIL_FROM=
```

Leave `RESEND_API_KEY` empty for local work: sign-in codes then print in the API terminal instead of being emailed.

Create the tables, then start the app:

```powershell
npm run migrate
npm run dev:local
```

Open http://localhost:5173. `dev:local` starts the API on port 3001 and the UI on port 5173 together; stop both with Ctrl+C. To run only the interface without a database, use `npm run dev`.

Other useful commands:

| Command | What it does |
|---|---|
| `npm test` | Runs all unit, backend and proof tests |
| `npm run build` | Production build in `dist/` |
| `npm run verify` | Tests, then build |
| `cd infra && npm install && npm test` | Infrastructure assertion tests |

For production on Vercel, also set `CRON_SECRET` (the daily job sends `Authorization: Bearer $CRON_SECRET`), use the database pooler address in `DATABASE_URL`, and set `RESEND_API_KEY` and `MAIL_FROM` to send real email.

## 9. Deploy to AWS

The account setup (MFA, budget alert, CLI profile, `cdk bootstrap`, storing the Resend key in SSM) is in [docs/aws-plan.md](docs/aws-plan.md). The deploy commands are in [docs/deploy-runbook.md](docs/deploy-runbook.md):

```powershell
cd infra
npm install
npx cdk deploy --profile santa -c alertEmail=YOU@EXAMPLE.COM -c siteOrigin=https://YOUR-AMPLIFY-URL
```

Then connect the repository in Amplify Hosting (build settings are in [`amplify.yml`](amplify.yml) and [`amplify.jsonc`](amplify.jsonc)) and set the `VITE_COGNITO_*` values from the stack outputs. `npx cdk destroy` removes everything.

## 10. Repository layout

```
src/              React app: pages, components, landing sections, pure rules in src/lib/
  lib/draw.js     the draw, verification and dropout repair (shared by every backend)
api/              Vercel serverless router and routes (current production demo)
backend/          AWS Lambda handlers on DynamoDB, with an in-memory store for tests
infra/            AWS CDK stack: Cognito, API Gateway, Lambda, DynamoDB, S3, Scheduler
db/migrations/    Plain SQL migrations for the Postgres version
docs/             Architecture, justification, runbook, audits, test checklist
scripts/          Migration runner and local development helpers
plan.md           The phased build plan the project followed
design.md         The design system: tokens, sections, themes
```

## 11. Testing and proofs

Run `npm test`. The root suite has 24 test files and 148 tests covering the draw and repair logic, validation, the proof tests, the backend on the in-memory store and the sign-in flow. 23 of them run the API against a real Postgres database, and are skipped unless `TEST_DATABASE_URL` points at a local one (see the top of `api/e2e.test.js`). Another 12 tests check the AWS setup: `cd infra && npm test`. All of them run automatically on every push. Notable ones:

| Test | What it shows |
|---|---|
| Proof: valid draw | 10,000 random groups with random rules, every draw valid |
| Proof: impossible only when true | Brute-force check on small groups |
| Proof: dropout repair | Valid for the rest, most pairs unchanged |
| Draw refused while a wishlist is missing | The business rule is enforced by the server |
| Infra: only the draw role writes pairings | IAM wall, asserted on the synthesized template |
| Infra: no Query or Scan on pairings | The `api` role cannot enumerate pairings |
| Infra: token check on every route except health | Nothing reaches Lambda unauthenticated |
| Infra: S3 blocks all public access | Private storage |

A manual end-to-end checklist is in [docs/manual-test-checklist.md](docs/manual-test-checklist.md).

## 12. Security and privacy

- Sign-in uses one-time email codes; no passwords are stored. Attempts are rate limited.
- A Santa never receives the identity of their own Santa, and never sees any pairing other than their receiver.
- The delivery address is shown only to the receiver's Santa, only while gifts are in play.
- Pairings are never written to logs or to the audit table.
- Security headers (CSP, HSTS, frame protection) are set; writes are rate limited.
- The data we keep: name, email, role, delivery address, wishlists, chat messages, task answers and purchase proof images. Deleting a group removes its draw, chat, tasks, proofs and thank-yous; users can export and delete their account.

The findings and fixes from our own review are in [docs/security-audit.md](docs/security-audit.md); a design review is in [docs/design-audit.md](docs/design-audit.md); every requirement checked against the build is in [docs/requirements-gap-report.md](docs/requirements-gap-report.md).

## 13. How it started and how we built it

The project began as a hackathon brief: build a Secret Santa app whose hard part is a valid draw under exclusions plus a quiet dropout repair, hosted on AWS with a justification for each service. We worked in short phases, one branch and one pull request per phase, with the plan written first ([plan.md](plan.md)) and a design system written alongside it ([design.md](design.md)). The git history reads as that story.

| When | What was built |
|---|---|
| 17 Dec | Repository, landing page and design system, phased plan, backend foundation |
| 18 Dec | Email-code sign-in; roles and delivery details; groups, invites and public pools; budget-checked wishlists; the draw; the 7-day timeline and daily job; purchase proof; notifications and the wishlist peek; anonymous chat, tasks and clues; delivery, thank-you and reveal; dropout repair, cancellation and security hardening; security audit; design pass; privacy, terms and account pages; organizer tools |
| 19 Dec | End-to-end walkthrough fixes; repair respects exclusion rules and is verified before saving; AWS architecture and per-service justification; CDK infrastructure with privacy tests; Cognito sign-in; Amplify build; DynamoDB backend core |
| 20 Dec | Sign-in codes through Resend and Cognito custom auth; draw and repair routes in the front end; the proof tests |

We first built the whole product on a stack we could ship quickly (Vercel and Postgres) so the rules and the experience were proven, then designed the AWS architecture around the three hard requirements and ported the backend to it, keeping the pure rule code unchanged.

### My role and how I used AI

A solo project by [Ganath Avinash](https://github.com/Ganath-Avinash), built with [Claude Code](https://www.anthropic.com/claude-code). I worked from the hackathon brief, one phase and one pull request at a time, and tested the live version by hand. Claude Code wrote most of the code; the commits it helped with name it as co-author.

## 14. Documentation index

| Document | Contents |
|---|---|
| [docs/aws-architecture.md](docs/aws-architecture.md) | Diagram, per-service decisions, DynamoDB key design, the hard part on AWS |
| [docs/justification-and-demo.md](docs/justification-and-demo.md) | Judge-facing justification, cost, 5-minute demo script |
| [docs/aws-plan.md](docs/aws-plan.md) | AWS account setup and phase list |
| [docs/deploy-runbook.md](docs/deploy-runbook.md) | Deploy and tear-down commands |
| [docs/finish-plan.md](docs/finish-plan.md) | How sign-in email was moved to Resend and the finishing plan |
| [backend/README.md](backend/README.md) | What is ported to Lambda and DynamoDB |
| [docs/security-audit.md](docs/security-audit.md) | Security review |
| [docs/design-audit.md](docs/design-audit.md) | Design review |
| [docs/requirements-gap-report.md](docs/requirements-gap-report.md) | Requirement-by-requirement status |
| [docs/manual-test-checklist.md](docs/manual-test-checklist.md) | Manual end-to-end test steps |

## Licence

[MIT](LICENSE)

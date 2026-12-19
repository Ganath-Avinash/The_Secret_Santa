# The Secret Santa on AWS: architecture and justification (Phase 14)

Region for everything: **ap-south-1 (Mumbai)**. Defined entirely in AWS CDK (Phase 15). Target cost: about $0 at hackathon scale (no WAF, no paid KMS key; check the Free Tier page).

## 1. Diagram

```mermaid
flowchart TB
  user([Browser: React app]) -->|HTTPS| cf[CloudFront]
  subgraph AWS["AWS ap-south-1"]
    cf --> amp[Amplify Hosting\nstatic site, CI/CD from GitHub]
    user -->|sign in: email code| cog[Cognito User Pool\npasswordless email OTP]
    user -->|/api + Cognito token| apigw[API Gateway HTTP API\nJWT authorizer + throttling]
    apigw --> api[Lambda: api\nroutes: groups, wishlist, join, chat, tasks...]
    apigw --> draw[Lambda: draw-repair-reveal\nonly role allowed to read pairings]
    api --> core[(DynamoDB: santa\nusers, groups, members, rules, wishlists)]
    draw --> core
    draw --> pair[(DynamoDB: pairings\nreadable by draw role + my-receiver call)]
    api --> pair
    api --> audit[(DynamoDB: audit\nappend only, never has pairings)]
    draw --> audit
    api -->|presigned URL| s3[(S3 private bucket\nreceipt photos, card images)]
    user -->|upload/download via presigned URL| s3
    eb[EventBridge Scheduler\nreminders, 7-day timeline, task expiry] --> sched[Lambda: scheduler]
    sched --> core
    sched --> pair
    api --> mail[Resend\ninvites, reminders, reveal]
    draw --> mail
    sched --> mail
    auth[Cognito sign-in Lambdas] --> mail
    api & draw & sched -.logs and traces.-> cw[CloudWatch Logs + X-Ray]
    bud[AWS Budgets alert] -.-> user
  end
```

Request path: browser to API Gateway (token checked before any code runs) to a Lambda to DynamoDB. The draw logic is the same pure code we have today (`src/lib/draw.js`), run inside one Lambda.

## 2. Service decisions (one line each)

| Service | Job | Why this and not the alternative |
|---|---|---|
| **Amplify Hosting** | Serves the React build, deploys from GitHub on every push | No server to run; per-branch previews; the hackathon's suggested host. Alternative (S3 + CloudFront by hand) is the same thing with more setup. |
| **CloudFront** | CDN and HTTPS in front of the site (Amplify includes it) and receipt/card images | Fast and cheap; keeps S3 private (no public bucket). |
| **Cognito User Pool** | Sign-up, email-code login (custom auth challenge Lambdas, code mailed through Resend), token issue, brute-force protection | We stop maintaining our own code-hashing and session logic (security-audit items 2 and 3 become AWS's job). API Gateway verifies its tokens before our code runs. |
| **API Gateway (HTTP API)** | Public front door for `/api/*`, JWT authorizer, throttling | Bad or unauthenticated requests cost nothing and never reach Lambda; throttling replaces our in-memory rate limiter (S10) without paying for WAF. |
| **Lambda (3 functions)** | `api` (everyday routes), `draw-repair-reveal` (the secret logic), `scheduler` (timed jobs) | Pay per call and scale to zero. Splitting means only one function ever has permission to read pairings, so the privacy rule is enforced by IAM, not just by code. |
| **DynamoDB, `santa` table** | Users, groups, members, exclusions, wishlists, gift prefs, chat, tasks, notifications | Serverless and pay per request; our access is always "by group" or "by user", which suits key-based lookups. (Postgres/Aurora would cost money and need a VPC.) |
| **DynamoDB, `pairings` table** | Who gives to whom | A separate table lets IAM say "only these roles can read it". A leak needs both a code bug and a policy bug. |
| **DynamoDB, `audit` table** | Append-only record of draws, removals, repairs, setting changes (never contains pairings) | Satisfies S12 and F48; keeps history away from the data players can touch. |
| **S3 (private bucket)** | Receipt photos and re-hosted product-card images | Block Public Access on, access only through short-lived presigned URLs created after the Lambda checks who is asking; images stop living in the database. |
| **Resend** (outside AWS) | Sign-in codes, invites, wishlist and buy reminders, reveal mail | Domain `ganathavinash.site` is already verified there, so there is no SES sandbox or production-access wait. The API key sits in SSM Parameter Store and only the Lambdas that send mail may read it. Cognito sends no email itself: three small Lambdas (define, create, verify auth challenge) make and check the 6-digit code. |
| **EventBridge Scheduler** | Daily and timed jobs: day-4 reminders, wishlist nudges, task expiry, 14-day reveal | Replaces Vercel cron; runs without any traffic and retries on failure. |
| **CloudWatch Logs + X-Ray** | Logs, alarms and request traces | Proof the draw ran and where time went. Logs never contain pairings (tested in Phase 17). |
| **IAM (least privilege)** | One role per Lambda | `api` role: no read on `pairings` except a conditioned get for the caller's own giver key. `draw-repair-reveal`: full pairings access. `scheduler`: limited. |
| **Encryption** | AWS-managed keys on DynamoDB and S3 | Encrypted at rest at no cost. A customer-managed KMS key (about $1 a month) is optional later. |
| **AWS Budgets** | Alert at the first dollar | Safety net for the free tier. |
| **AWS CDK** | Everything above as code, one command to deploy or destroy | Repeatable, reviewable by judges, easy teardown. |

Dropped on purpose: **WAF** (paid; throttling is enough), **customer-managed KMS** (paid), **VPC** (not needed with DynamoDB and S3, and avoids NAT cost).

## 3. The hard part on this design

| Problem | How it works on AWS |
|---|---|
| Valid draw under rules | `draw-repair-reveal` reads members and exclusions, runs `makeAssignments`, then `verifyDraw`. |
| Atomic, no half-published draw | One `TransactWriteItems` writes all pairings (max 30 people, so 30 items, under DynamoDB's 100 limit) plus the group status change, with a condition `status = 'open'`. All or nothing. |
| Two organizers or two dropouts at once | Optimistic lock: the group item has a `version`; every draw or repair is a conditional write on it. The loser gets a clear "someone else changed this, try again" instead of corrupt data. (Replaces `select … for update`.) |
| Quiet repair | `repairRing` computes the new loop; `verifyDraw` checks it; one transaction swaps only the changed pairings and writes an audit event with a version number. If no valid loop exists, nothing is written and the organizer is notified. |
| No leaks | Players get only `GET /my-receiver` (key = their own id from the token). Pairings are never in list or group responses. Leak tests in Phase 17 call every route as every role. |

## 4. DynamoDB keys (access patterns)

`santa`: `PK = GROUP#<id>` with `SK` of `META`, `MEMBER#<userId>`, `RULE#<a>#<b>`, `WISH#<userId>#<n>`, `PREF#<userId>`, `MSG#<giver>#<ts>`; `PK = USER#<id>` with `SK = PROFILE` and `NOTIF#<ts>`. One index (`GSI1`: member to group list) powers "my groups". Invite code lookup: `GSI2` on `INVITE#<code>`.
`pairings`: `PK = GROUP#<id>`, `SK = GIVER#<userId>`, attribute `receiverId` (one item per giver).
`audit`: `PK = GROUP#<id>`, `SK = <timestamp>#<event>`.

## 5. What changes in the code (Phase 16 preview)

Routes keep their current logic; only the data layer changes. A single module `data/` exposes functions (`getGroup`, `joinGroup`, `saveDraw`, …) with a DynamoDB implementation. Pure logic (`draw.js`, `wishlist.js`, `groups.js`, `timeline.js`, `tasks.js`) moves unchanged.

## 6. Your account steps (Phase 14)

Follow `docs/aws-plan.md` section 4 (MFA, budget alert, IAM Identity Center, AWS CLI, `aws configure sso`, `cdk bootstrap`, Resend key in SSM).

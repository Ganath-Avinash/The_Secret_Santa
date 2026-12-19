# The Secret Santa on AWS: account walkthrough and phases

The architecture, diagram and service justifications live in `docs/aws-architecture.md` (audit thread). This file is the account walkthrough for Luna and the phase list. Where the two differ, `aws-architecture.md` wins (for example: no customer-managed KMS key and no WAF, to stay near $0).

Status: draft v1 (Phase 14). Region for everything: **ap-south-1 (Mumbai)**. Pick one region and never mix.

## 1. The hard part (what we must actually solve, not just mention)

> Draw a valid Secret Santa assignment under organizer exclusions, repair it when someone drops out, and never let anyone (including the organizer, other members, our own logs) learn who has whom.

| Sub-problem | How we solve it | How we prove it |
|---|---|---|
| Valid draw | Random derangement (nobody draws themselves) with exclusion pairs, solved as a constrained cycle search with retries and a clear "impossible" error | Property tests: 10,000 random groups, every result is one-to-one, no self, no exclusion violated |
| Dropout repair | Re-draw only the broken chain: the dropped person's Santa takes the dropped person's receiver, then exclusions are re-checked and a local swap fixes conflicts | Tests: after any single dropout the other assignments are unchanged unless forced, and the result is still valid |
| No leaks | Assignments live in one DynamoDB table that only the draw/reveal Lambda role can read. API responses return only "your receiver". Logs never contain pairings. Receivers never see their Santa until reveal | Tests that call every route as every role and assert the pairing never appears in a response or a log line |

## 2. Architecture and why each piece is there

```
Browser (React SPA)
   |  HTTPS
   v
AWS Amplify Hosting (CloudFront CDN)  ---- static site
   |
   |  fetch /api/*  (Authorization: Cognito token)
   v
API Gateway (HTTP API)  -- JWT authorizer checks the Cognito token before any code runs
   |
   v
Lambda (Node.js 22, one function per route group, same router code we already have)
   |-- DynamoDB (users, groups, members, assignments, wishlists, messages, notifications)
   |-- S3 private bucket (proof-of-purchase images, presigned URLs only)
   |-- SES (OTP, invite, reminder, reveal emails)

EventBridge Scheduler --> Lambda (deadline checks, wishlist reminders, task expiry)
CloudWatch Logs + Alarms (errors, throttles, cost) ; AWS Budgets (cost cap)
All of it created by AWS CDK (infrastructure as code, one command to deploy or destroy)
```

| Service | Job in our app | Why this and not the alternative |
|---|---|---|
| **Amplify Hosting** | Serves the built React app, HTTPS, CDN, deploy from Git | Zero server to manage, free tier covers us, preview per branch. Alternative S3+CloudFront is the same thing with more setup |
| **Cognito User Pool** | Sign-in with email code, issues the token | We should not hand-roll auth on a hackathon judged on AWS. Cognito stores users, rate-limits attempts, and API Gateway can verify its tokens without our code. Replaces our home-made OTP and session code |
| **API Gateway (HTTP API)** | Public front door for `/api/*` | Validates the token before Lambda is invoked (bad requests cost nothing), throttles abuse, cheaper than REST API |
| **Lambda** | Runs the draw, repair, reveal, and all routes | Pay per call, scales to zero, and our current Vercel handlers port with a thin adapter. Also gives one controlled place where the privacy rules run |
| **DynamoDB** | All app data (your decision on the card) | Serverless, pay per request, free tier is generous. Transactions let the draw write all assignments atomically (all or nothing). Strong consistent reads where privacy matters |
| **S3 (private)** | Proof-of-purchase images | Block Public Access on, access only through short-lived presigned URLs created after Lambda checks who is asking |
| **SES** | Sends OTP, invite, reminder, reveal emails | Cheap and in-account, replaces Resend. Starts in sandbox: verify our own emails, request production access early |
| **EventBridge Scheduler** | Fires deadlines, reminders, task expiry | Replaces Vercel Cron, runs even when no one is using the site, retries on failure |
| **IAM (least privilege)** | One role per Lambda | The reveal and draw roles are the only ones allowed to read the assignments table. This is the technical backbone of the privacy claim |
| **CloudWatch + Budgets** | Logs, alarms, spend cap | Proves it works, catches errors, protects the free tier |
| **CDK** | Defines all of the above in code | Repeatable, reviewable, and judges can read it. One command tears it all down |

## 3. Phases

| Phase | Goal | Done when |
|---|---|---|
| 13 | Finish and merge the current stack, tests green | `npm run verify` passes on main |
| 14 | This document, plus AWS account safely set up (MFA, budget alert, CLI, SSO login) | `aws sts get-caller-identity` works, budget alert exists |
| 15 | CDK project: Cognito, DynamoDB, S3, KMS, API Gateway, Lambda shell, SES identity, Scheduler | `cdk deploy` succeeds, `/health` answers from AWS |
| 16 | Port routes and draw logic to Lambda and DynamoDB behind one data-layer module | Every existing feature works against DynamoDB locally and in AWS |
| 17 | Prove the hard part with the tests in section 1 | Property tests and leak tests all pass |
| 18 | Deploy frontend to Amplify, end-to-end test on the live URL, demo script, justification doc, architecture diagram | Live URL walks through all roles end to end |

## 4. Account setup, step by step (Phase 14)

Do these in order. Each has a one-line why. Never paste keys into chat or commit them.

**Step 1. Sign in as root and turn on MFA.**
Console, top-right account name, Security credentials, Assign MFA device (use an authenticator app).
Why: the root user can do anything including close the account, so it needs a second lock.

**Step 2. Set a budget alert before building anything.**
Console, Billing and Cost Management, Budgets, Create budget, template "Zero spend budget" (alerts the moment anything costs money). Then Billing preferences, tick "Receive Free Tier usage alerts".
Why: this is the safety net that keeps us inside the free tier.

**Step 3. Create a daily-use admin sign-in (IAM Identity Center).**
Console, search "IAM Identity Center", Enable (choose region ap-south-1). Users, Add user (you). Permission sets, Create, "AdministratorAccess" is fine for a solo hackathon account. AWS accounts, select your account, Assign users, pick your user and the permission set. Check your email and set a password and MFA.
Why: you log in with a short-lived session instead of storing a permanent secret key on your laptop, so there is nothing to leak.

**Step 4. Install the AWS CLI.** (PowerShell)
```powershell
winget install Amazon.AWSCLI
aws --version
```
Why: the CLI is how CDK and our scripts talk to your account.

**Step 5. Connect the CLI to your account.**
```powershell
aws configure sso
```
It asks for the start URL (shown on the Identity Center page), region `ap-south-1`, then opens a browser to approve. Name the profile `santa`. Then:
```powershell
aws sts get-caller-identity --profile santa
```
It should print your account id. Why: proves the login works with no keys stored.

**Step 6. Install CDK and prepare the account once.**
```powershell
npm install -g aws-cdk
cdk bootstrap --profile santa
```
Why: bootstrap creates one small storage bucket and roles CDK needs to deploy for us.

**Step 7. Verify the sender email in SES (start early).**
Console, Amazon SES, Identities, Create identity, Email address, click the link in the email. Also verify any teammate or judge email you want to send to, because new accounts are in "sandbox" and can only email verified addresses. Request production access (Account dashboard) once the app is deployed.
Why: SES refuses to send from unverified senders, and the production request can take a day.

**Step 8. Student account note.** The Skill Builder student account is for learning labs and credits and cannot host our app. We deploy in the free AWS account. If the hackathon gives credits through Skill Builder or a promo code, add them under Billing, Credits.

## 5. Deploy the infrastructure (Phase 15), after Step 6

The code is in `infra/`. It defines every service as CDK code; nothing is created until you deploy.

```powershell
cd infra
npm install
npm test
npx cdk synth
npx cdk deploy --profile santa -c senderEmail=YOUR_EMAIL -c alertEmail=YOUR_EMAIL
```
- `npm test` checks the privacy rules in the template (only the draw function can write pairings, bucket is private, every route except health needs a token, no WAF or paid KMS).
- `cdk synth` turns the code into a CloudFormation template (a plan) with no cost.
- `cdk deploy` creates it for real in ap-south-1. It prints the API URL, user pool id, client id and table names.
- `npx cdk destroy --profile santa` removes everything again.

The three Lambda functions are placeholders that answer `{ok: true}`. Phase 16 swaps in the real handlers.

# The Secret Santa on AWS: why each choice, and the demo script

Diagram: `docs/aws-architecture.svg`. Longer notes and table layout: `docs/aws-architecture.md`.

## The problem and the hard part

A Secret Santa app has one secret that must never leak: **who gives to whom**. The hard part is three things at once:

1. **A valid draw** under the organizer's exclusions (nobody draws themselves or an excluded person).
2. **Repair when someone drops out** after the draw, changing as few pairings as possible.
3. **No leaks**: not to other players, not to the organizer, not into logs.

## How the AWS design solves it (not just mentions it)

| Requirement | Technical answer | Where to see it |
|---|---|---|
| Nobody but the draw logic can write pairings | Pairings live in their own DynamoDB table. Three Lambda functions have three IAM roles. Only the `draw` role has write access to the pairings table. | `infra/lib/santa-stack.mjs`, test "lets only the draw role write pairings" |
| Everyday code cannot read all pairings | The `api` role can only `GetItem` on the pairings table (no Query, no Scan, no writes), and the key comes from the verified token, so it returns only the caller's own receiver. | test "no Query or Scan on pairings" |
| A draw is all or nothing, even with two organizers clicking | One DynamoDB transaction writes every pairing and the group status, with a version check. The loser gets "try again", never half a draw. | `backend/src/domain/draw.js` |
| Unauthenticated calls never reach our code | API Gateway checks the Cognito token before invoking Lambda. Only `/api/health` is open. | test "checks a Cognito token on every route except health" |
| Pairings never in logs or audit | Audit table records events (draw, repair) without pairings; error logs carry no pairing data. | leak tests (Phase 17) |
| Receipts and card images are private | S3 with Block Public Access, only short-lived presigned URLs. | test "blocks all public access" |

## Why each service (one line each)

- **Amplify Hosting**: serves the React site on a CDN with HTTPS and deploys from GitHub; no server to run.
- **Cognito**: sign-up, tokens and attempt limits are AWS's job; the emailed code is made and checked by three small Lambdas and sent through Resend, so we do not hand-roll security-sensitive code.
- **API Gateway (HTTP API)**: the front door that checks tokens before code runs and throttles abuse, cheaper than REST API.
- **Lambda (3 functions)**: pay per call, scales to zero; splitting by function is what lets IAM enforce the privacy rule.
- **DynamoDB (3 tables)**: serverless, pay per request, transactions for the atomic draw; separate tables so IAM can wall off pairings.
- **S3**: private storage for photos, accessed only through presigned URLs.
- **EventBridge Scheduler**: timed reminders, deadlines and expiry without a server running.
- **Resend + SSM Parameter Store**: app email from our own domain, with the API key stored encrypted in SSM and readable by one parameter only.
- **CloudWatch + X-Ray**: logs, an alarm on draw failures, and request traces.
- **CDK**: the whole stack as code; one command to deploy, one to destroy.

## Cost

Everything bills per request and idles at close to zero. We run on the AWS Free plan (credits, no card charges) and expect well under $1 in total. No WAF, no VPC and no customer-managed KMS key, on purpose.

## Demo script (about 5 minutes)

1. **Open the live site.** "It is hosted on Amplify, served by CloudFront."
2. **Sign up as the organizer.** Enter name and email, receive a code, sign in. "Cognito handles this; no passwords."
3. **Create a group** with a budget and add an exclusion (two people who must not be paired).
4. **Invite two or three people** (second browser or incognito, other emails). Each signs in and adds a wishlist.
5. **Draw.** Click draw. "One transaction wrote all pairings. Only the draw Lambda's role can do that."
6. **Show a player's view:** they see only their own receiver. Open the browser network tab: the API returns one name, never the full list.
7. **Drop someone out** after the draw. "The repair changes only what it must, re-checks the exclusions, and writes in one transaction. If no valid repair exists, nothing changes and the organizer is told."
8. **Show the AWS console briefly:** the three DynamoDB tables, the IAM role of the `api` function (no write on pairings), and X-Ray or CloudWatch for the draw call.
9. **Finish with the reveal** and `cdk destroy` as the closing line: "the whole thing is code."

## Fill in before submitting

- Live URL: ______  Date deployed: ______
- Proof tests result (Phase 17): ______

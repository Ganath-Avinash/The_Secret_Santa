# Finish plan: The Secret Santa fully on AWS, email only through Resend

Status: **draft for Luna's approval. No code has been changed.**
Region: ap-south-1 (Mumbai). Profile: `santa`. Stack: `SecretSanta`.

## 0. What you asked for

1. Every email goes through **Resend** (domain `ganathavinash.site`), including the sign-in codes (OTPs). No SES anywhere.
2. Everything else stays on AWS: Cognito, API Gateway, Lambda, DynamoDB, S3, EventBridge Scheduler, Amplify.
3. A step-by-step guide, with realistic times and commands that are correct.

## 1. Why the sign-in codes do not arrive

Today the app uses Cognito's built-in "email code" sign-in, and Cognito sends that email itself with its default sender. AWS's own docs say [email OTP needs the Essentials plan **and an SES email configuration**](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html); the default sender is also capped at a small daily volume. We never set up SES, so the code is requested but no email goes out. (I have read this in the docs but not yet proven it with a live test; step 1 below fixes it either way.)

So "OTP through Resend" is not a setting. Cognito must stop being the one that sends the code.

## 2. Options for sending the code with Resend

| | A. Custom Email Sender trigger | **B. Custom auth challenge triggers (recommended)** | C. Skip Cognito for sign-in |
|---|---|---|---|
| How | Cognito encrypts the code with a KMS key and calls our Lambda, which decrypts it and sends it with Resend | Three tiny Lambdas (Define, Create, Verify) run the sign-in. Create makes the 6-digit code and emails it via Resend; Verify checks it | Our own code table plus our own tokens |
| Extra AWS cost | KMS key about **$1 per month**. Our budget alert fires at $1, so it would trigger by itself | **$0** (Lambda free tier, Cognito Essentials includes 10,000 monthly users) | $0 |
| Needs SES? | The AWS footnote suggests Cognito may still want SES configured for native OTP even with a custom sender. Unproven, so a risk | **No.** Nothing about it touches SES | No |
| Frontend change | None (keeps today's flow) | `src/lib/cognito.js` switches to Cognito's `CUSTOM_AUTH` flow. About 100 lines | Large |
| Keeps API Gateway's token check | Yes | **Yes** (same Cognito tokens, same authorizer) | No. We would lose the strongest "judge" point |
| Code is stored where | Never stored (encrypted in flight) | Only inside Cognito's sign-in session (3 to 15 minutes), never in our database | In our database |

**Recommendation: B.** It is certain to work without SES, costs nothing, keeps API Gateway checking Cognito tokens, and fits "Cognito + Lambda + Resend". The price is a little more code and a frontend change that I will test against the live pool.

Decisions inside B (so you are not surprised later):

- **Sign-up** uses a Pre-Sign-up Lambda that confirms the account immediately. That means Cognito sends no email at all, so its default sender is never used. Proof of owning the email comes from entering the code at first sign-in. A name typed at sign-up can be changed in the profile.
- **Anti-spam:** the Create Lambda allows one code per email per 60 seconds and at most 5 per hour (a small row in the existing DynamoDB table with an expiry). This also protects Resend's free quota (100 emails a day on the free plan; the demo will not get near it, but a spammer could).
- **Code rules:** 6 digits from a secure random source, 10-minute life (set the pool's sign-in session to 10 minutes), 3 wrong tries then a new code is required (Cognito's built-in limit).
- **Remove:** `aws-cdk-lib/aws-ses` import, the `ses.EmailIdentity`, the `ses:SendEmail` permission, and the `senderEmail` setting. The CDK test is updated to assert "no SES resource exists".
- **Resend key** stays in SSM at `/secretsanta/resend-api-key`. Only the Create-challenge Lambda and the app Lambdas may read it.

## 3. What is left to make the whole app work on AWS

What exists: stack deployed, Amplify site up, Resend mail module, backend branch `feat/p16-backend` (draw, repair, core routes, notifications, invites).

> **Warning:** `feat/p16-backend` exists only as a local branch (commit `5b69b34`). It is **not pushed to GitHub**, and the folder it lives in belongs to a stalled thread. Before anything else we should push it so nothing is lost.

**Re-scoped to a 3 to 4 hour budget (Luna's call).** In that time we cannot port everything, so the plan is cut into "must" and "later". The "must" part is the hard part the project is judged on: sign-in, create group, join, wishlists, **draw, dropout repair, my receiver, no-leak proofs**, live on AWS with real emails.

| # | Piece | Time | Scope |
|---|---|---|---|
| 1 | Sign-in codes through Resend, SES removed from the stack (**code and tests already written**, wiring and deploy left) | 40 min | MUST |
| 2 | Frontend: new sign-in flow (`CUSTOM_AUTH`), Cognito token on every call, `VITE_*` settings, draw and repair call the new routes, IDs become user IDs, for the screens the core flow uses | 60 to 75 min | MUST |
| 3 | Phase 17 proofs on the core: valid draw, dropout repair, no-leak across every route and role, two simultaneous draws | 35 min | MUST |
| 4 | Deploy, live test on the Amplify URL with real emails, fix what breaks | 45 to 60 min (30 of yours) | MUST |
| 5 | Docs: SES text removed, demo script matches what really works | 15 min | MUST |
| 6 | Simple delivery and reveal, plus the hourly scheduler (reminders, deadline) | 45 min | STRETCH, only if 1 to 5 finish early |
| 7 | **Later (not in these 3 to 4 hours):** chat, tasks and clues, purchases and receipt photos (S3), late joiners, peek, account export and delete | 6 to 9 h | Next session. These screens will show "not available yet" on AWS; the old Vercel site is untouched and still has them |

**Total: about 3 to 3.5 hours for the must-haves.** The risk is step 4: live systems surprise us, so I protect it by not starting the stretch until step 4 is green.

## 4. The order, and what you do at each step

I will run these **one at a time and wait for your "done"** before the next. Your part is small.

### Step 1: Safety check (you, about 5 minutes)

This confirms your login still works and the Resend key is in AWS, **without printing the key**.

```powershell
aws sts get-caller-identity --profile santa
```
Why: proves the CLI is logged in to the right account. If it says the session expired, run `aws sso login --profile santa` (or tell me the error).

```powershell
aws ssm get-parameter --name /secretsanta/resend-api-key --query Parameter.Name --output text --profile santa --region ap-south-1
```
Why: shows only the parameter's name. It must print `/secretsanta/resend-api-key`. Never add `--with-decryption`; that would print the secret.

And push the backend branch so it is safe on GitHub:
```powershell
git push origin feat/p16-backend
```
Why: today it exists only on your computer.

### Step 2: I build the sign-in change (me, 2 to 3 hours; you wait)

I change `infra/lib/santa-stack.mjs` (after checking `git status` and with the infrastructure thread's OK), add the auth Lambdas and tests, update `src/lib/cognito.js`, and run all tests locally. I will tell you the exact `cdk deploy` command and what to expect on screen.

### Step 3: Deploy and test the code email (you, about 15 minutes)

```powershell
cd infra
npx cdk deploy --profile santa -c alertEmail=YOUR_EMAIL -c siteOrigin=https://the-secret-santa.amplify.app
```
Why: creates the three sign-in Lambdas and removes SES. CDK will list security changes and ask `Do you wish to deploy these changes (y/n)?`. I will tell you what the list should say before you press `y`. It takes 3 to 6 minutes.

Then open the Amplify site, request a sign-in code for your own email, and tell me whether it arrived and how long it took (expect under 10 seconds; check spam once).

### Steps 4 to 7: frontend and proofs (me, about 1.5 to 2 hours)

You only review short summaries. I do not need AWS commands from you until step 8.

### Step 8: Final deploy and live test (together, about 1 hour, 30 to 45 minutes of yours)

One more `cdk deploy`, an Amplify redeploy (Amplify rebuilds by itself when `main` changes), then we run the whole game with 3 or 4 email addresses: create a group, join, wishlists, draw, drop one person, repair, chat, task, reveal.

### Step 9: Demo and wrap-up (me, 1 hour)

Updated architecture and demo script, no SES mentioned.

## 5. Who builds what (decided: this thread does the "must" list; the "later" backend routes wait for the next session) (to avoid edit collisions)

Three threads touch the same repo today:

- **"Build and deploy Secret Santa on AWS"** owns `infra/` and Amplify. I will not edit its files without checking `git status` and asking through the coordinator. My only `infra/` change in step 2 is the Cognito and SES part of `santa-stack.mjs` plus its test.
- **"Audit app against feature requirements"** owns `feat/p16-backend`, but its device link dropped and it is stalled.
- **This thread** takes the auth work immediately.

**My proposal:** this thread also finishes the remaining backend routes, working from `5b69b34` on a new branch `feat/p16-backend-finish`, so the stalled thread's work is not overwritten. If the audit thread comes back, it should stay on reviewing and not edit `backend/`. **This needs your yes**, because two threads writing the same files is how work gets lost.

## 6. Decisions I need from you

1. Approve option B (custom auth challenge, $0) over option A (custom email sender, about $1 a month).
2. Allow this thread to take over the remaining backend work (section 5).
3. OK to push `feat/p16-backend` to GitHub (step 1).

## 7. Risks

- Resend's free plan: 100 emails a day. Fine for a demo, thin for real use.
- Cognito's `CUSTOM_AUTH` and the old `USER_AUTH` flow cannot be mixed in one client; I will switch the app client to the new flow and keep the old Vercel/Supabase site untouched.
- Your account is under an organization with service control policies; some commands or regions may be blocked. If a deploy is refused I will show you the exact message instead of guessing.
- The backend estimate is the largest and the least certain.

# Deploy runbook (Phases 15 and 18)

Do the account steps in `docs/aws-plan.md` section 4 first. Region everywhere: **ap-south-1**.

## A. Deploy the backend with CDK

```powershell
cd infra
npm install
npm test
npx cdk synth
npx cdk deploy --profile santa -c senderEmail=YOU@EXAMPLE.COM -c alertEmail=YOU@EXAMPLE.COM -c siteOrigin=https://YOUR-AMPLIFY-URL
```
- Why `synth` first: it builds the CloudFormation template and the Lambda bundles without creating anything, so mistakes cost nothing.
- Why `siteOrigin`: API Gateway and the S3 bucket only accept browser calls from your site's address (CORS). Before the site exists use `http://localhost:5173`, then redeploy with the real address.
- Once the real handlers are in `backend/` (Phase 16) CDK bundles them with esbuild automatically. Until then it deploys small placeholders.
- Copy the **Outputs** it prints: `ApiUrl`, `UserPoolId`, `UserPoolClientId`.
- Email: the app sends its mail (invites, reminders, reveal) through **Resend** from `hello@ganathavinash.site`, so no SES production access is needed. Store the Resend key once, locally, from your existing `.env.local` (the key never goes in chat or Git):
  ```powershell
  cd ..
  $k = ((Get-Content .env.local | Where-Object { $_ -match '^RESEND_API_KEY=' }) -replace '^RESEND_API_KEY=','').Trim('"')
  aws ssm put-parameter --name /secretsanta/resend-api-key --type SecureString --value $k --overwrite --profile santa --region ap-south-1
  ```
  Sign-in codes are sent by Cognito itself (about 50 a day, fine for the demo).
- Smoke test: open `ApiUrl/api/health` in a browser. It should answer `{"ok":true,...}` with no login.

## B. Host the React app with Amplify

1. Push the branch to GitHub.
2. Console, **AWS Amplify**, Create new app, **Host web app**, GitHub, pick `the_secret_santa` and the branch. Amplify finds `amplify.yml` by itself.
3. Hosting, Environment variables, add:
   - `VITE_API_URL` = the `ApiUrl` output
   - `VITE_COGNITO_USER_POOL_ID` = `UserPoolId`
   - `VITE_COGNITO_CLIENT_ID` = `UserPoolClientId`
   - `VITE_COGNITO_REGION` = `ap-south-1`
4. Hosting, **Rewrites and redirects**, add one rule so page refreshes on `/groups/...` work:
   source `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`, target `/index.html`, type `200 (Rewrite)`.
5. Save and deploy. Copy the `https://<branch>.<id>.amplifyapp.com` address, then rerun the CDK deploy from step A with that as `siteOrigin`.

## C. Check it end to end on the live URL
Sign up with an email code, create a group, join with a second email, add wishlists, draw, open "my receiver", remove a person (repair), reveal. Use verified SES addresses until production access is granted.

## D. Tear down (stops all cost)
```powershell
cd infra
npx cdk destroy --profile santa
```
Delete the Amplify app in its console, and the Identity Center user if you no longer need it.

import { CfnOutput, Duration, RemovalPolicy, Stack, Tags } from 'aws-cdk-lib'
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2'
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers'
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import * as budgets from 'aws-cdk-lib/aws-budgets'
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch'
import * as cognito from 'aws-cdk-lib/aws-cognito'
import * as ddb from 'aws-cdk-lib/aws-dynamodb'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs'
import * as logs from 'aws-cdk-lib/aws-logs'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as scheduler from 'aws-cdk-lib/aws-scheduler'
import * as targets from 'aws-cdk-lib/aws-scheduler-targets'
import * as ses from 'aws-cdk-lib/aws-ses'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { API_THROTTLE, LAMBDA } from './limits.mjs'

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const stubDir = (name) => here(`../lambda-stubs/${name}`)
const DEFAULT_BACKEND = here('../../backend')

export class SantaStack extends Stack {
  constructor(scope, id, props = {}) {
    super(scope, id, props)
    const { senderEmail, alertEmail, siteOrigin, backendDir = DEFAULT_BACKEND, mailFrom = 'Secret Santa <hello@ganathavinash.site>' } = props
    // App email goes through Resend (domain ganathavinash.site already verified there), so no SES production access is needed.
    // The Resend API key lives in SSM Parameter Store (SecureString), created by hand once: see docs/deploy-runbook.md.
    const RESEND_KEY_PARAM = '/secretsanta/resend-api-key'
    // Real handlers are bundled once ../backend exists (Phase 16). Until then, and for the scheduler
    // which is not ported yet, a tiny placeholder answers {ok:true} so the stack still deploys.
    const hasBackend = existsSync(`${backendDir}/src/handlers`)
    Tags.of(this).add('project', 'the-secret-santa')

    // ---------- Data: three tables so IAM can wall off the pairings ----------
    const table = (name, extra = {}) =>
      new ddb.Table(this, name, {
        partitionKey: { name: 'PK', type: ddb.AttributeType.STRING },
        sortKey: { name: 'SK', type: ddb.AttributeType.STRING },
        billingMode: ddb.BillingMode.PAY_PER_REQUEST, // no capacity to pay for when idle
        encryption: ddb.TableEncryption.AWS_OWNED, // encrypted at rest, free; no paid KMS key
        removalPolicy: RemovalPolicy.DESTROY, // hackathon: `cdk destroy` leaves nothing behind
        ...extra,
      })

    const santa = table('SantaTable', { timeToLiveAttribute: 'ttl' })
    santa.addGlobalSecondaryIndex({ // "my groups": member -> group
      indexName: 'GSI1',
      partitionKey: { name: 'GSI1PK', type: ddb.AttributeType.STRING },
      sortKey: { name: 'GSI1SK', type: ddb.AttributeType.STRING },
    })
    santa.addGlobalSecondaryIndex({ // invite code -> group
      indexName: 'GSI2',
      partitionKey: { name: 'GSI2PK', type: ddb.AttributeType.STRING },
    })
    const pairings = table('PairingsTable') // PK GROUP#id, SK GIVER#userId
    const audit = table('AuditTable') // append-only, never holds pairings

    // ---------- Private bucket for receipts and card images ----------
    const bucket = new s3.Bucket(this, 'MediaBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
      cors: [{
        allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
        allowedOrigins: [siteOrigin],
        allowedHeaders: ['*'],
        maxAge: 3000,
      }],
    })

    // ---------- Auth: Cognito with passwordless email code ----------
    const userPool = new cognito.UserPool(this, 'UserPool', {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: false },
        fullname: { required: true, mutable: true },
      },
      featurePlan: cognito.FeaturePlan.ESSENTIALS, // required for email-code sign-in
      signInPolicy: { allowedFirstAuthFactors: { password: true, emailOtp: true } },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: RemovalPolicy.DESTROY,
    })
    const client = userPool.addClient('WebClient', {
      generateSecret: false, // a browser app cannot keep a secret
      authFlows: { user: true }, // choice-based sign-in (email code)
      accessTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(14), // matches the old 14-day session
      preventUserExistenceErrors: true,
    })

    // ---------- Compute: three functions, three roles ----------
    const fn = (name, { timeout = LAMBDA.timeoutSeconds, env = {}, entry } = {}) => {
      const common = {
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64, // cheaper per ms than x86
        memorySize: LAMBDA.memoryMb,
        timeout: Duration.seconds(timeout),
        tracing: lambda.Tracing.ACTIVE, // X-Ray
        logGroup: new logs.LogGroup(this, `${name}Logs`, {
          retention: LAMBDA.logRetentionDays,
          removalPolicy: RemovalPolicy.DESTROY,
        }),
        environment: {
          SANTA_TABLE: santa.tableName,
          PAIRINGS_TABLE: pairings.tableName,
          AUDIT_TABLE: audit.tableName,
          MEDIA_BUCKET: bucket.bucketName,
          SENDER_EMAIL: senderEmail ?? '',
          MAIL_PROVIDER: 'resend',
          MAIL_FROM: mailFrom,
          RESEND_KEY_PARAM,
          SITE_ORIGIN: siteOrigin,
          ...env,
        },
      }
      if (entry && hasBackend) {
        return new NodejsFunction(this, `${name}Fn`, {
          ...common,
          entry,
          handler: 'handler',
          bundling: {
            format: OutputFormat.ESM,
            mainFields: ['module', 'main'],
            banner: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
            externalModules: ['@aws-sdk/*'], // already in the Node 22 Lambda runtime
            minify: true,
            sourceMap: false,
          },
        })
      }
      return new lambda.Function(this, `${name}Fn`, {
        ...common,
        handler: 'index.handler',
        code: lambda.Code.fromAsset(stubDir(name)),
      })
    }

    const apiFn = fn('api', { entry: here('../lambda-entries/api.mjs') })
    const drawFn = fn('draw', { timeout: LAMBDA.drawTimeoutSeconds, entry: here('../lambda-entries/draw.mjs') })
    const schedFn = fn('scheduler')

    // everyday routes: read/write the game data, never write pairings
    santa.grantReadWriteData(apiFn)
    audit.grantWriteData(apiFn)
    bucket.grantReadWrite(apiFn) // presigned URLs are signed with this role
    // IAM cannot restrict by sort key, so "only your own receiver" is enforced in code
    // and tested in Phase 17; IAM still blocks Query, Scan and every write.
    pairings.grant(apiFn, 'dynamodb:GetItem')

    // the secret logic: the only role that may write pairings
    santa.grantReadWriteData(drawFn)
    pairings.grantReadWriteData(drawFn)
    audit.grantWriteData(drawFn)

    // timed jobs: read the pairings to nudge Santas, never change them
    santa.grantReadWriteData(schedFn)
    pairings.grantReadData(schedFn)
    audit.grantWriteData(schedFn)

    const mailPolicy = new iam.PolicyStatement({
      actions: ['ses:SendEmail'],
      resources: [`arn:aws:ses:${this.region}:${this.account}:identity/*`],
    })
    const keyPolicy = new iam.PolicyStatement({ // read exactly one secret, nothing else in SSM
      actions: ['ssm:GetParameter'],
      resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter${RESEND_KEY_PARAM}`],
    })
    ;[apiFn, drawFn, schedFn].forEach((f) => { f.addToRolePolicy(mailPolicy); f.addToRolePolicy(keyPolicy) })

    // ---------- API Gateway: token checked before any code runs ----------
    const authorizer = new HttpJwtAuthorizer(
      'CognitoJwt',
      `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`,
      { jwtAudience: [client.userPoolClientId] },
    )
    const httpApi = new apigw.HttpApi(this, 'Api', {
      apiName: 'secret-santa',
      defaultAuthorizer: authorizer,
      corsPreflight: {
        allowOrigins: [siteOrigin],
        allowMethods: [apigw.CorsHttpMethod.ANY],
        allowHeaders: ['authorization', 'content-type'],
        maxAge: Duration.hours(1),
      },
    })
    const apiInt = new HttpLambdaIntegration('ApiInt', apiFn)
    const drawInt = new HttpLambdaIntegration('DrawInt', drawFn)

    httpApi.addRoutes({ // public health check, no token
      path: '/api/health',
      methods: [apigw.HttpMethod.GET],
      integration: apiInt,
      authorizer: new apigw.HttpNoneAuthorizer(),
    })
    for (const action of ['draw', 'repair', 'reveal']) { // routes into the secret function
      httpApi.addRoutes({
        path: `/api/groups/{groupId}/${action}`,
        methods: [apigw.HttpMethod.POST],
        integration: drawInt,
      })
    }
    httpApi.addRoutes({ // everything else. Not ANY: an ANY route would also catch the browser's OPTIONS preflight
      // and demand a token for it (401), which blocks every call from the site. Without an OPTIONS route
      // API Gateway answers the preflight itself, using the corsPreflight settings above.
      path: '/api/{proxy+}',
      methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST, apigw.HttpMethod.PUT, apigw.HttpMethod.PATCH, apigw.HttpMethod.DELETE],
      integration: apiInt,
    })
    const stage = httpApi.defaultStage.node.defaultChild
    stage.defaultRouteSettings = {
      throttlingRateLimit: API_THROTTLE.rateLimit,
      throttlingBurstLimit: API_THROTTLE.burstLimit,
    }

    // ---------- Timed jobs ----------
    new scheduler.Schedule(this, 'HourlyTick', {
      schedule: scheduler.ScheduleExpression.rate(Duration.hours(1)),
      target: new targets.LambdaInvoke(schedFn, { retryAttempts: 2 }),
      description: 'deadlines, reminders, task expiry, reveal (replaces Vercel cron)',
    })

    // ---------- Email (only when a sender is given) ----------
    if (senderEmail) {
      new ses.EmailIdentity(this, 'Sender', {
        identity: ses.Identity.email(senderEmail),
      })
    }

    // ---------- Watch and cap ----------
    new cloudwatch.Alarm(this, 'DrawErrors', {
      metric: drawFn.metricErrors({ period: Duration.minutes(5) }),
      threshold: 1,
      evaluationPeriods: 1,
      alarmDescription: 'the draw/repair/reveal function failed',
    })
    if (alertEmail) {
      new budgets.CfnBudget(this, 'MonthlyBudget', {
        budget: {
          budgetType: 'COST',
          timeUnit: 'MONTHLY',
          budgetLimit: { amount: 5, unit: 'USD' },
        },
        notificationsWithSubscribers: [{
          notification: {
            notificationType: 'ACTUAL',
            comparisonOperator: 'GREATER_THAN',
            threshold: 1,
            thresholdType: 'ABSOLUTE_VALUE',
          },
          subscribers: [{ subscriptionType: 'EMAIL', address: alertEmail }],
        }],
      })
    }

    const out = (name, value) => new CfnOutput(this, `Out${name}`, { value })
    out('ApiUrl', httpApi.apiEndpoint)
    out('UserPoolId', userPool.userPoolId)
    out('UserPoolClientId', client.userPoolClientId)
    out('MediaBucket', bucket.bucketName)
    out('SantaTable', santa.tableName)
    out('PairingsTable', pairings.tableName)
    out('AuditTable', audit.tableName)
  }
}

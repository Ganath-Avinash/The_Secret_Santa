import { App } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { SantaStack } from '../lib/santa-stack.mjs'

const build = (props = {}) =>
  Template.fromStack(
    new SantaStack(new App(), 'T', {
      env: { account: '111111111111', region: 'ap-south-1' },
      siteOrigin: 'https://example.test',
      ...props,
    }),
  )

describe('privacy walls', () => {
  const t = build()

  it('keeps pairings in their own table, apart from game data and audit', () => {
    expect(Object.keys(t.findResources('AWS::DynamoDB::Table'))).toHaveLength(3)
  })

  // every IAM statement that touches the pairings table, tagged with its role
  const pairingsGrants = () =>
    Object.values(t.findResources('AWS::IAM::Policy')).flatMap((p) =>
      p.Properties.PolicyDocument.Statement
        .filter((s) => JSON.stringify(s.Resource).includes('PairingsTable'))
        .flatMap((s) => [].concat(s.Action).map((action) => ({ role: p.Properties.Roles[0].Ref, action }))),
    )
  const WRITES = /^dynamodb:(PutItem|UpdateItem|BatchWriteItem|DeleteItem)$/

  it('lets only the draw role write pairings', () => {
    const writers = new Set(pairingsGrants().filter((g) => WRITES.test(g.action)).map((g) => g.role))
    expect([...writers].every((r) => r.startsWith('drawFn'))).toBe(true)
    expect(writers.size).toBe(1)
  })

  it('gives the everyday api function no Query or Scan on pairings', () => {
    const doc = JSON.stringify(
      Object.values(t.findResources('AWS::IAM::Policy'))
        .filter((p) => p.Properties.Roles.some((r) => r.Ref.startsWith('apiFn')))
        .map((p) => p.Properties.PolicyDocument),
    )
    const pairingsStatements = JSON.parse(doc)
      .flatMap((d) => d.Statement)
      .filter((s) => JSON.stringify(s.Resource).includes('PairingsTable'))
    expect(pairingsStatements.flatMap((s) => s.Action)).toEqual(['dynamodb:GetItem'])
  })
})

describe('edge and storage', () => {
  const t = build()

  it('blocks all public access to the media bucket', () => {
    t.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: Match.objectLike({
        BlockPublicAcls: true, BlockPublicPolicy: true,
        IgnorePublicAcls: true, RestrictPublicBuckets: true,
      }),
    })
  })

  it('checks a Cognito token on every route except health', () => {
    const routes = Object.values(t.findResources('AWS::ApiGatewayV2::Route')).map((r) => r.Properties)
    const open = routes.filter((r) => r.AuthorizationType === 'NONE').map((r) => r.RouteKey)
    expect(open).toEqual(['GET /api/health'])
    expect(routes.length).toBeGreaterThan(1)
    t.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', { AuthorizerType: 'JWT' })
  })

  it('leaves the browser preflight (OPTIONS) to API Gateway, so CORS works', () => {
    const keys = Object.values(t.findResources('AWS::ApiGatewayV2::Route')).map((r) => r.Properties.RouteKey)
    expect(keys.some((k) => k.startsWith('ANY ') || k.startsWith('OPTIONS '))).toBe(false)
  })

  it('signs in with an emailed code from our own Lambdas, not Cognito email or SES', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      LambdaConfig: Match.objectLike({
        PreSignUp: Match.anyValue(),
        DefineAuthChallenge: Match.anyValue(),
        CreateAuthChallenge: Match.anyValue(),
        VerifyAuthChallengeResponse: Match.anyValue(),
      }),
    })
    t.hasResourceProperties('AWS::Cognito::UserPoolClient', { ExplicitAuthFlows: ['ALLOW_CUSTOM_AUTH', 'ALLOW_REFRESH_TOKEN_AUTH'] })
  })

  it('sets API throttling', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      DefaultRouteSettings: Match.objectLike({ ThrottlingRateLimit: Match.anyValue() }),
    })
  })

  it('stays free: no WAF, no customer-managed KMS key', () => {
    expect(Object.keys(t.findResources('AWS::WAFv2::WebACL'))).toHaveLength(0)
    expect(Object.keys(t.findResources('AWS::KMS::Key'))).toHaveLength(0)
  })

  it('lets every function read only the Resend key parameter', () => {
    const stmts = Object.values(t.findResources('AWS::IAM::Policy'))
      .flatMap((p) => p.Properties.PolicyDocument.Statement)
      .filter((st) => [].concat(st.Action).includes('ssm:GetParameter'))
    expect(stmts).toHaveLength(4) // api, draw, scheduler and the sign-in code sender
    expect(JSON.stringify(stmts)).toContain('/secretsanta/resend-api-key')
  })

  it('uses no SES at all (all email goes through Resend)', () => {
    expect(Object.keys(t.findResources('AWS::SES::EmailIdentity'))).toHaveLength(0)
    expect(JSON.stringify(t.toJSON())).not.toMatch(/ses:|SES/)
  })

  it('creates the budget alert only when asked', () => {
    expect(Object.keys(t.findResources('AWS::Budgets::Budget'))).toHaveLength(0)
    const t2 = build({ alertEmail: 'b@example.test' })
    expect(Object.keys(t2.findResources('AWS::Budgets::Budget'))).toHaveLength(1)
  }, 60000)
})

#!/usr/bin/env node
import { App } from 'aws-cdk-lib'
import { SantaStack } from '../lib/santa-stack.mjs'

const app = new App()

// Optional settings, passed as: cdk deploy -c alertEmail=you@example.com
const ctx = (k) => app.node.tryGetContext(k)

new SantaStack(app, 'SecretSanta', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-south-1' },
  alertEmail: ctx('alertEmail'),
  mailFrom: ctx('mailFrom') ?? undefined,
  siteOrigin: ctx('siteOrigin') ?? 'http://localhost:5173',
})

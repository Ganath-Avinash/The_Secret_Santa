import { describe, expect, it } from 'vitest';
import { memoryStore } from '../src/store/memory.js';
import { createMailer } from '../src/mail.js';
import { allowSend, createAuthHandlers, defineAuth } from '../src/handlers/auth.js';

const ev = (extra = {}, session = []) => ({ userName: 'a@b.test', request: { userAttributes: { email: 'a@b.test' }, session, ...extra }, response: {} });

describe('sign-in code (custom auth challenge)', () => {
  it('sends a 6-digit code through the mailer, once, and keeps it only in the session', async () => {
    const store = memoryStore(); const mailer = createMailer({ env: {} });
    const { createAuth } = createAuthHandlers({ store, mailer, random: () => '042917' });
    const out = await createAuth(ev());
    expect(mailer.outbox).toHaveLength(1);
    expect(mailer.outbox[0].to).toBe('a@b.test');
    expect(mailer.outbox[0].text).toContain('042917');
    expect(out.response.privateChallengeParameters.answer).toBe('042917');
    expect(JSON.stringify(out.response.publicChallengeParameters)).not.toContain('042917');
    expect(JSON.stringify(store.log)).not.toContain('042917'); // the code never reaches the database
  });
  it('a wrong try reuses the same code and sends no second email', async () => {
    const mailer = createMailer({ env: {} });
    const { createAuth } = createAuthHandlers({ store: memoryStore(), mailer, random: () => '111111' });
    const out = await createAuth(ev({}, [{ challengeName: 'CUSTOM_CHALLENGE', challengeResult: false, challengeMetadata: 'CODE-222222' }]));
    expect(out.response.privateChallengeParameters.answer).toBe('222222');
    expect(mailer.outbox).toHaveLength(0);
  });
  it('an unknown address gets no email and the same-looking response', async () => {
    const mailer = createMailer({ env: {} });
    const { createAuth } = createAuthHandlers({ store: memoryStore(), mailer });
    const out = await createAuth(ev({ userNotFound: true }));
    expect(mailer.outbox).toHaveLength(0);
    expect(out.response.publicChallengeParameters.hint).toBe('email_code');
  });
  it('limits sends: one a minute, five an hour', async () => {
    const store = memoryStore();
    expect(await allowSend(store, 'a@b.test', 1_000_000)).toBe(true);
    expect(await allowSend(store, 'a@b.test', 1_030_000)).toBe(false);
    for (let i = 1; i < 5; i++) expect(await allowSend(store, 'a@b.test', 1_000_000 + i * 61_000)).toBe(true);
    expect(await allowSend(store, 'a@b.test', 1_000_000 + 5 * 61_000)).toBe(false);
    expect(await allowSend(store, 'a@b.test', 1_000_000 + 3_700_000)).toBe(true);
  });
  it('verify accepts only the exact code', async () => {
    const { verifyAuth } = createAuthHandlers({ store: memoryStore(), mailer: createMailer({ env: {} }) });
    const check = async (answer) => (await verifyAuth({ request: { privateChallengeParameters: { answer: '123456' }, challengeAnswer: answer }, response: {} })).response.answerCorrect;
    expect(await check('123456')).toBe(true);
    expect(await check(' 123456 ')).toBe(true);
    expect(await check('123457')).toBe(false);
    expect(await check('')).toBe(false);
  });
  it('define: challenge, then tokens on success, fail after 3 wrong tries', async () => {
    const run = async (session, extra) => (await defineAuth({ request: { session, ...extra }, response: {} })).response;
    expect(await run([])).toMatchObject({ challengeName: 'CUSTOM_CHALLENGE', issueTokens: false, failAuthentication: false });
    expect(await run([{ challengeName: 'CUSTOM_CHALLENGE', challengeResult: true }])).toMatchObject({ issueTokens: true });
    const bad = { challengeName: 'CUSTOM_CHALLENGE', challengeResult: false };
    expect(await run([bad, bad])).toMatchObject({ challengeName: 'CUSTOM_CHALLENGE' });
    expect(await run([bad, bad, bad])).toMatchObject({ failAuthentication: true, issueTokens: false });
    expect(await run([], { userNotFound: true })).toMatchObject({ failAuthentication: true });
  });
});

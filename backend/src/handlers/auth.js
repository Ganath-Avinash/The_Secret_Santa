// Sign-in codes through Resend. Cognito runs these four Lambda triggers (custom auth challenge), so Cognito itself
// never sends an email and SES is not used. The code lives only in Cognito's sign-in session (private challenge
// parameters and metadata), never in our database. Only a send counter (for anti-spam) is stored, with an expiry.
import { randomInt, timingSafeEqual } from 'node:crypto';
import { createMailer } from '../mail.js';
import { T } from '../store/keys.js';

const MIN_GAP_MS = 60_000; // one code per email per minute
const MAX_PER_HOUR = 5;
const MAX_TRIES = 3; // wrong tries inside one sign-in session before it is cancelled

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function codeEmail(code) {
  const text = `Your Secret Santa sign-in code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.`;
  const html = `<div style="font-family:Georgia,serif;background:#faf7f0;padding:32px"><div style="max-width:460px;margin:auto;background:#fffdf8;border:1px solid #e4dcc9;border-radius:18px;padding:32px;color:#2b2f24">
<h1 style="font-size:22px;margin:0 0 12px">Your sign-in code</h1>
<p style="font-family:Arial,sans-serif;font-size:34px;letter-spacing:8px;font-weight:700;margin:0 0 16px">${esc(code)}</p>
<p style="font-family:Arial,sans-serif;margin:0">Type this code on the Secret Santa page. It works for 10 minutes. If you did not ask for it, ignore this email.</p></div></div>`;
  return { subject: `${code} is your Secret Santa code`, text, html };
}

/** Allows a send when the last one was over a minute ago and fewer than 5 happened this hour. Records it. */
export async function allowSend(store, email, now = Date.now()) {
  const key = { PK: `OTPLIMIT#${email}`, SK: 'SENDS' };
  const cur = await store.get(T.SANTA, key);
  const sends = (cur?.sends || []).filter((t) => now - t < 3_600_000);
  if (sends.length && now - sends[sends.length - 1] < MIN_GAP_MS) return false;
  if (sends.length >= MAX_PER_HOUR) return false;
  sends.push(now);
  await store.put(T.SANTA, { ...key, sends, ttl: Math.floor(now / 1000) + 7200 });
  return true;
}

export const preSignUp = async (event) => { // no Cognito email: the code at first sign-in proves the address
  event.response.autoConfirmUser = true;
  event.response.autoVerifyEmail = true;
  return event;
};

export const defineAuth = async (event) => {
  const s = event.request.session || [];
  const last = s[s.length - 1];
  const r = event.response;
  if (event.request.userNotFound) { r.issueTokens = false; r.failAuthentication = true; return event; }
  if (last?.challengeName === 'CUSTOM_CHALLENGE' && last.challengeResult === true) { r.issueTokens = true; r.failAuthentication = false; }
  else if (s.length >= MAX_TRIES) { r.issueTokens = false; r.failAuthentication = true; }
  else { r.issueTokens = false; r.failAuthentication = false; r.challengeName = 'CUSTOM_CHALLENGE'; }
  return event;
};

export function createAuthHandlers({ store, mailer = createMailer(), random = () => String(randomInt(0, 1_000_000)).padStart(6, '0'), now = Date.now } = {}) {
  const createAuth = async (event) => {
    const s = event.request.session || [];
    const prev = s[s.length - 1]?.challengeMetadata;
    let code;
    if (prev?.startsWith('CODE-')) code = prev.slice(5); // wrong try: same code, no new email
    else {
      code = random();
      const email = String(event.request.userAttributes?.email || event.userName || '').toLowerCase();
      if (!event.request.userNotFound && email && await allowSend(store, email, now())) {
        await mailer.sendMail({ to: email, ...codeEmail(code) });
      } // blocked or unknown address: say nothing different, so nobody can probe which emails exist
    }
    event.response.publicChallengeParameters = { hint: 'email_code' };
    event.response.privateChallengeParameters = { answer: code };
    event.response.challengeMetadata = `CODE-${code}`;
    return event;
  };
  const verifyAuth = async (event) => {
    const a = Buffer.from(String(event.request.privateChallengeParameters?.answer ?? ''));
    const b = Buffer.from(String(event.request.challengeAnswer ?? '').trim());
    event.response.answerCorrect = a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
    return event;
  };
  return { createAuth, verifyAuth };
}

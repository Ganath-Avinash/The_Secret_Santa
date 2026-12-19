import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_COGNITO_CLIENT_ID', 'client123');
vi.stubEnv('VITE_API_URL', 'https://api.example.test');
vi.stubEnv('VITE_COGNITO_REGION', 'ap-south-1');
const store = new Map();
vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) });

const { requestCode, verifyCode, getIdToken, signedIn, signOutLocal, cognitoEnabled } = await import('./cognito.js');

// A fake Cognito: records each call and answers from a script.
function fakeCognito(script) {
  const calls = [];
  const fetchImpl = async (_url, init) => {
    const target = init.headers['X-Amz-Target'].split('.')[1];
    const body = JSON.parse(init.body);
    calls.push({ target, body });
    const r = script[target]?.(body);
    return { ok: !r?.__type, json: async () => r ?? {} };
  };
  return { calls, fetchImpl };
}

beforeEach(() => store.clear());

describe('cognito sign-in', () => {
  it('is on when the settings exist', () => expect(cognitoEnabled).toBe(true));

  it('signs a new person up, asks for the email code, and stores tokens after the right code', async () => {
    const { calls, fetchImpl } = fakeCognito({
      SignUp: () => ({}),
      InitiateAuth: () => ({ ChallengeName: 'EMAIL_OTP', Session: 's1' }),
      RespondToAuthChallenge: () => ({ AuthenticationResult: { IdToken: 'id.jwt', RefreshToken: 'r', ExpiresIn: 3600 } }),
    });
    await requestCode({ email: ' Ana@Example.com ', name: 'Ana', signUp: true }, fetchImpl);
    await verifyCode({ email: 'ana@example.com', code: '123456' }, fetchImpl);
    expect(calls.map((c) => c.target)).toEqual(['SignUp', 'InitiateAuth', 'RespondToAuthChallenge']);
    expect(calls[0].body.Password).toBeUndefined(); // passwordless
    expect(calls[0].body.Username).toBe('ana@example.com');
    expect(calls[1].body.AuthParameters.PREFERRED_CHALLENGE).toBe('EMAIL_OTP');
    expect(calls[2].body.ChallengeResponses.EMAIL_OTP_CODE).toBe('123456');
    expect(signedIn()).toBe(true);
    expect(await getIdToken(fetchImpl)).toBe('id.jwt');
  });

  it('skips sign-up for a returning person and tolerates an existing account', async () => {
    const { calls, fetchImpl } = fakeCognito({
      SignUp: () => ({ __type: 'x#UsernameExistsException' }),
      InitiateAuth: () => ({ ChallengeName: 'SELECT_CHALLENGE', Session: 's1' }),
      RespondToAuthChallenge: () => ({ ChallengeName: 'EMAIL_OTP', Session: 's2' }),
    });
    await requestCode({ email: 'a@b.co', name: 'A', signUp: true }, fetchImpl);
    expect(calls.map((c) => c.target)).toEqual(['SignUp', 'InitiateAuth', 'RespondToAuthChallenge']);
    expect(calls[2].body.ChallengeResponses.ANSWER).toBe('EMAIL_OTP');
  });

  it('turns a wrong code into the message code the screen already shows', async () => {
    const { fetchImpl } = fakeCognito({
      InitiateAuth: () => ({ ChallengeName: 'EMAIL_OTP', Session: 's1' }),
      RespondToAuthChallenge: () => ({ __type: 'com.amazonaws#CodeMismatchException' }),
    });
    await requestCode({ email: 'a@b.co' }, fetchImpl);
    await expect(verifyCode({ email: 'a@b.co', code: '000000' }, fetchImpl)).rejects.toMatchObject({ code: 'wrong_code' });
    expect(signedIn()).toBe(false);
  });

  it('refreshes an expired token and signs out when the refresh fails', async () => {
    store.set('santa.tokens', JSON.stringify({ idToken: 'old', refreshToken: 'r', expiresAt: Date.now() - 1000 }));
    const ok = fakeCognito({ InitiateAuth: () => ({ AuthenticationResult: { IdToken: 'new', ExpiresIn: 3600 } }) });
    expect(await getIdToken(ok.fetchImpl)).toBe('new');
    expect(ok.calls[0].body.AuthFlow).toBe('REFRESH_TOKEN_AUTH');

    store.set('santa.tokens', JSON.stringify({ idToken: 'old', refreshToken: 'r', expiresAt: Date.now() - 1000 }));
    const bad = fakeCognito({ InitiateAuth: () => ({ __type: 'NotAuthorizedException' }) });
    expect(await getIdToken(bad.fetchImpl)).toBeNull();
    expect(signedIn()).toBe(false);
  });

  it('signOutLocal clears the tokens', () => {
    store.set('santa.tokens', '{}');
    signOutLocal();
    expect(store.size).toBe(0);
  });
});

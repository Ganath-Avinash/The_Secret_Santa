// Sign-in with Amazon Cognito (email one-time code, no password). Used only when the VITE_COGNITO_* settings exist,
// so the current Postgres/cookie sign-in keeps working until the AWS version is deployed.
//
// Flow (Cognito "choice-based" passwordless sign-in):
//   new person:  SignUp (name + email, no password) -> InitiateAuth USER_AUTH + EMAIL_OTP -> RespondToAuthChallenge (code) -> tokens
//   returning:   InitiateAuth USER_AUTH + EMAIL_OTP -> RespondToAuthChallenge (code) -> tokens
// The API receives the ID token (it carries the email and name; the access token does not).

const env = import.meta.env || {};
export const cognitoConfig = {
  region: env.VITE_COGNITO_REGION || 'ap-south-1',
  clientId: env.VITE_COGNITO_CLIENT_ID || '',
  apiUrl: (env.VITE_API_URL || '').replace(/\/$/, ''),
};
export const cognitoEnabled = Boolean(cognitoConfig.clientId && cognitoConfig.apiUrl);

const STORE = 'santa.tokens';
const SKEW_MS = 60_000; // refresh a minute before the token really expires

export class CognitoError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

// Maps Cognito's error names onto the codes Auth.jsx already knows how to show.
const ERROR_CODES = {
  CodeMismatchException: 'wrong_code',
  ExpiredCodeException: 'code_expired',
  NotAuthorizedException: 'wrong_code', // wrong or expired code, or too many attempts on this session
  TooManyRequestsException: 'too_many_requests',
  LimitExceededException: 'too_many_requests',
  InvalidParameterException: 'invalid_email',
  UserNotFoundException: 'name_required',
};

async function call(target, body, fetchImpl = fetch) {
  const res = await fetchImpl(`https://cognito-idp.${cognitoConfig.region}.amazonaws.com/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const name = String(data.__type || '').split('#').pop();
    throw new CognitoError(ERROR_CODES[name] || name || 'server_error', data.message);
  }
  return data;
}

const normEmail = (e) => String(e || '').trim().toLowerCase();
let pendingSession = null; // challenge session between "send code" and "verify"

/** Sends the 6-digit code. `name` is needed (and used) only for a new account. */
export async function requestCode({ email, name, signUp }, fetchImpl) {
  const username = normEmail(email);
  if (signUp) {
    try {
      await call('SignUp', {
        ClientId: cognitoConfig.clientId, Username: username,
        UserAttributes: [{ Name: 'email', Value: username }, { Name: 'name', Value: name }],
      }, fetchImpl);
    } catch (e) {
      if (e.code !== 'UsernameExistsException') throw e; // already registered: just sign them in
    }
  }
  const out = await call('InitiateAuth', {
    ClientId: cognitoConfig.clientId, AuthFlow: 'USER_AUTH',
    AuthParameters: { USERNAME: username, PREFERRED_CHALLENGE: 'EMAIL_OTP' },
  }, fetchImpl);
  pendingSession = out;
  if (out.ChallengeName === 'SELECT_CHALLENGE') {
    pendingSession = await call('RespondToAuthChallenge', {
      ClientId: cognitoConfig.clientId, ChallengeName: 'SELECT_CHALLENGE', Session: out.Session,
      ChallengeResponses: { USERNAME: username, ANSWER: 'EMAIL_OTP' },
    }, fetchImpl);
  }
}

/** Checks the code and stores the tokens. */
export async function verifyCode({ email, code }, fetchImpl) {
  if (!pendingSession?.Session) throw new CognitoError('code_expired');
  const out = await call('RespondToAuthChallenge', {
    ClientId: cognitoConfig.clientId, ChallengeName: 'EMAIL_OTP', Session: pendingSession.Session,
    ChallengeResponses: { USERNAME: normEmail(email), EMAIL_OTP_CODE: String(code) },
  }, fetchImpl);
  if (!out.AuthenticationResult) { pendingSession = out; throw new CognitoError('wrong_code'); }
  pendingSession = null;
  saveTokens(out.AuthenticationResult);
}

function saveTokens(r, keepRefresh) {
  const t = { idToken: r.IdToken, refreshToken: r.RefreshToken || keepRefresh, expiresAt: Date.now() + (r.ExpiresIn || 3600) * 1000 };
  localStorage.setItem(STORE, JSON.stringify(t));
  return t;
}
const readTokens = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } };

export const signedIn = () => Boolean(readTokens()?.refreshToken);
export const signOutLocal = () => localStorage.removeItem(STORE);

/** A valid ID token for the Authorization header, refreshed when it is about to expire. Null when signed out. */
export async function getIdToken(fetchImpl) {
  const t = readTokens();
  if (!t) return null;
  if (t.expiresAt - SKEW_MS > Date.now()) return t.idToken;
  try {
    const out = await call('InitiateAuth', {
      ClientId: cognitoConfig.clientId, AuthFlow: 'REFRESH_TOKEN_AUTH', AuthParameters: { REFRESH_TOKEN: t.refreshToken },
    }, fetchImpl);
    return saveTokens(out.AuthenticationResult, t.refreshToken).idToken;
  } catch {
    signOutLocal(); // refresh token expired or revoked
    return null;
  }
}

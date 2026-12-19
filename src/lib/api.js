// Single place the UI talks to the backend.
// Default: same-origin with cookies (Vercel version). With the VITE_COGNITO_* settings: the AWS API with a Cognito token.
import { cognitoConfig, cognitoEnabled, getIdToken } from './cognito.js';

export class ApiError extends Error {
  constructor(status, code, fields, data) {
    super(code || `HTTP ${status}`);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.data = data;
  }
}

// On AWS the draw is its own Lambda (the only one allowed to write pairings), so it has its own route.
const awsRoute = (path, method, body) =>
  method === 'POST' && path === '/draw' && body?.groupId ? `/groups/${body.groupId}/draw` : path;

export async function api(path, { method = 'GET', body } = {}) {
  const headers = body ? { 'Content-Type': 'application/json' } : {};
  let base = '/api';
  let credentials = 'same-origin';
  if (cognitoEnabled) {
    base = `${cognitoConfig.apiUrl}/api`;
    credentials = 'omit';
    const token = await getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    else if (path === '/me') throw new ApiError(401, 'unauthenticated'); // signed out: no request needed
  }
  if (cognitoEnabled) path = awsRoute(path, method, body);
  const res = await fetch(`${base}${path}`, {
    method,
    credentials,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error, data.fields, data);
  return data;
}

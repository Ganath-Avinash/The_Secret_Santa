// Turns an API Gateway (HTTP API, payload v2) event into a small request object and back.
export const STATUS = {
  not_found: 404, unauthenticated: 401, forbidden: 403, invalid_id: 400, invalid_group: 400, invalid_profile: 400, invalid_wishlist: 400, invalid_setting: 400,
  group_closed: 409, group_full: 409, not_enough_members: 409, wishlists_incomplete: 409, no_valid_draw: 409, repair_impossible: 409, conflict: 409,
  use_repair: 409, too_many_rules: 409, too_many_open_groups: 429, role_cannot_organize: 403, role_cannot_participate: 403, profile_incomplete: 400,
  removed: 403, cannot_remove_organizer: 400,
};

export function parse(event) {
  const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
  const path = String(event.rawPath || event.path || '/').replace(/\/$/, '') || '/';
  let body = {};
  if (event.body) { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body); } catch { body = {}; } }
  return { method, path, query: event.queryStringParameters || {}, params: event.pathParameters || {}, body, claims: event.requestContext?.authorizer?.jwt?.claims || null };
}

export function respond(status, body) {
  return { statusCode: status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) };
}

// A domain result is either data or { error, ...extra }.
export const reply = (r, okStatus = 200) => (r?.error ? respond(STATUS[r.error] || 400, r) : respond(okStatus, r));
export const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

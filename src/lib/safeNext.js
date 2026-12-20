// Where to go after signing in. Only a path on this site (optionally with a simple query such as ?group=<id>) is accepted, so a crafted
// /auth?next=... link can never send someone to another site. Anything else falls back to the default page.
export const safeNext = (n, fallback) =>
  (typeof n === 'string' && /^\/(?!\/)[A-Za-z0-9/_-]*(\?[A-Za-z0-9=&_-]*)?$/.test(n) ? n : fallback);

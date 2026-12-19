// All DynamoDB key shapes in one place (see docs/aws-architecture.md section 4).
export const T = { SANTA: 'santa', PAIRINGS: 'pairings', AUDIT: 'audit' };
export const group = (g) => `GROUP#${g}`;
export const user = (u) => `USER#${u}`;
export const k = {
  meta: (g) => ({ PK: group(g), SK: 'META' }),
  member: (g, u) => ({ PK: group(g), SK: `MEMBER#${u}` }),
  invite: (g, email) => ({ PK: group(g), SK: `MEMBER#e:${String(email).toLowerCase()}` }),
  rule: (g, a, b) => ({ PK: group(g), SK: `RULE#${a}#${b}` }),
  wish: (g, u, n) => ({ PK: group(g), SK: `WISH#${u}#${String(n).padStart(2, '0')}` }),
  pref: (g, u) => ({ PK: group(g), SK: `PREF#${u}` }),
  profile: (u) => ({ PK: user(u), SK: 'PROFILE' }),
  pairing: (g, giver) => ({ PK: group(g), SK: `GIVER#${giver}` }),
};
export const inviteIndex = (code) => `INVITE#${String(code).toUpperCase()}`;

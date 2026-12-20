// End-to-end API tests against a real Postgres. They only run when TEST_DATABASE_URL points at a LOCAL database that has
// the migrations applied (never production: the guard below refuses any other host).
//   docker run --rm -e POSTGRES_PASSWORD=pw -p 54329:5432 postgres:16   (then: DATABASE_URL=... npm run migrate)
//   TEST_DATABASE_URL=postgres://postgres:pw@localhost:54329/postgres npm test
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';

const URL_ = process.env.TEST_DATABASE_URL || '';
const local = /^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(URL_);
const run = URL_ && local ? describe : describe.skip;

let handleApi, db, hashCode;
const SECRET = 'e2e-secret-e2e-secret-e2e-secret';
const tag = randomUUID().slice(0, 8);
const U = {};

async function cookieFor(id) {
  const t = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(id).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode(SECRET));
  return `ss_session=${t}`;
}

// Calls the API router exactly like the serverless function would (body parsed, query parsed), as `who` (a key of U) or anonymous.
async function call(who, method, path, { body, query = {}, headers = {}, rawBody } = {}) {
  const url = new URL(`http://localhost/api/${path}`);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  const req = { method, url: url.pathname + url.search, query: { ...query }, body: body ?? {}, headers: { host: 'localhost', ...headers }, socket: { remoteAddress: `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } };
  if (rawBody !== undefined) Object.defineProperty(req, 'body', { get() { const e = new Error('Invalid JSON'); e.statusCode = 400; throw e; } });
  if (who) req.headers.cookie = await cookieFor(U[who].id);
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; this.writableEnded = true; } };
  await handleApi(req, res);
  let json = null;
  try { json = JSON.parse(res.body); } catch { /* not json (image) */ }
  return { status: res.statusCode, json, res };
}

async function mkUser(key, role, extra = {}) {
  const sql = db();
  const full = role === 'O' ? {} : { address_line: '12 MG Road, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', phone: '9876543210' };
  const [u] = await sql`insert into users (name, email, role, address_line, city, state, pincode, phone)
    values (${extra.name || key}, ${`${key}-${tag}@e2e.test`}, ${role}, ${full.address_line ?? null}, ${full.city ?? null}, ${full.state ?? null}, ${full.pincode ?? null}, ${full.phone ?? null}) returning id, email`;
  U[key] = u;
}

const items = (n = 3) => Array.from({ length: n }, (_, i) => ({ title: `Gift ${i + 1}`, price: 400, url: '', note: '' }));
const tinyPng = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]).toString('base64');

run('API end to end (real Postgres)', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = URL_;
    process.env.SESSION_SECRET = SECRET;
    delete process.env.VERCEL;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    ({ handleApi } = await import('./_lib/router.js'));
    ({ db } = await import('./_lib/db.js'));
    ({ hashCode } = await import('./_lib/otp.js'));
    await mkUser('org', 'O');
    for (const k of ['a', 'b', 'c', 'd']) await mkUser(k, 'P');
    await mkUser('opOrg', 'OP');
    await mkUser('outsider', 'P');
  });
  afterAll(async () => { await db().end({ timeout: 1 }); });

  const state = {};

  it('sign-in: wrong codes are limited, the right code starts a session', async () => {
    const email = `signin-${tag}@e2e.test`;
    const sql = db();
    await sql`insert into otp_codes (email, code_hash, expires_at) values (${email}, ${hashCode('123456', email)}, now() + interval '10 minutes')`;
    for (let i = 0; i < 5; i++) expect((await call(null, 'POST', 'auth/verify', { body: { email, code: '000000', name: 'Newbie' } })).status).toBe(400);
    expect((await call(null, 'POST', 'auth/verify', { body: { email, code: '123456', name: 'Newbie' } })).status).toBe(429); // locked even for the right code
    await sql`insert into otp_codes (email, code_hash, expires_at) values (${email}, ${hashCode('654321', email)}, now() + interval '10 minutes')`;
    const ok = await call(null, 'POST', 'auth/verify', { body: { email, code: '654321', name: 'Newbie' } });
    expect(ok.status).toBe(200);
    expect(ok.res.headers['set-cookie']).toMatch(/HttpOnly/);
    expect((await call(null, 'POST', 'auth/verify', { body: { email, code: '654321', name: 'Newbie' } })).status).not.toBe(200); // single use
  });

  it('unauthenticated and malformed requests are refused cleanly', async () => {
    for (const p of ['me', 'groups', 'group', 'wishlist', 'receiver', 'notifications', 'messages', 'purchase', 'reveal']) expect((await call(null, 'GET', p, { query: { id: randomUUID(), groupId: randomUUID() } })).status).toBe(401);
    expect((await call('a', 'GET', 'group', { query: { id: '-'.repeat(36) } })).status).toBe(400); // was a 500: 36 dashes passed the id check
    expect((await call('a', 'GET', 'group', { query: { id: randomUUID() } })).status).toBe(404);
    expect((await call('a', 'POST', 'me', {})).status).toBe(405);
    expect((await call('a', 'PATCH', 'me', { rawBody: '{bad' })).status).toBe(400); // malformed JSON is the caller's fault, not a 500
    expect((await call(null, 'GET', 'nope')).status).toBe(404);
    expect((await call(null, 'GET', 'constructor')).status).toBe(404);
    expect((await call('a', 'POST', 'cancel', { body: { groupId: 'x' }, headers: { origin: 'https://evil.example' } })).status).toBe(403);
  });

  it('profile: only whitelisted fields change', async () => {
    const r = await call('a', 'PATCH', 'me', { body: { name: 'Alice', email: 'evil@x.com', id: randomUUID(), role: 'P' } });
    expect(r.status).toBe(200);
    expect(r.json.user.email).toBe(U.a.email);
    expect(r.json.user.name).toBe('Alice');
    expect((await call('a', 'PATCH', 'me', { body: { phone: '123' } })).status).toBe(400);
  });

  it('organizer creates a group; players join with the invite code; late/closed rules hold', async () => {
    expect((await call('a', 'POST', 'groups', { body: { name: 'Nope', budget: 500 } })).status).toBe(403); // P cannot organize
    expect((await call('org', 'POST', 'groups', { body: { name: 'X', budget: 10 } })).status).toBe(400);
    const g = await call('org', 'POST', 'groups', { body: { name: 'Team Santa', budget: 500, description: 'Office swap' } });
    expect(g.status).toBe(201);
    state.gid = g.json.group.id;
    const [{ invite_code: code }] = await db()`select invite_code from groups where id = ${state.gid}`;
    state.code = code;
    expect((await call('outsider', 'GET', 'group', { query: { id: state.gid } })).status).toBe(404); // not a member: cannot even probe
    expect((await call('a', 'GET', 'join', { query: { code } })).json.group.name).toBe('Team Santa');
    for (const k of ['a', 'b', 'c', 'd']) expect((await call(k, 'POST', 'join', { body: { code } })).status).toBe(200);
    expect((await call('a', 'POST', 'join', { body: { code } })).json.already).toBe(true);
    expect((await call('org', 'POST', 'join', { body: { code } })).status).toBe(403); // organizer-only role cannot play
    // only the organizer sees the code and member emails
    expect((await call('a', 'GET', 'group', { query: { id: state.gid } })).json.group.inviteCode).toBeNull();
    const og = await call('org', 'GET', 'group', { query: { id: state.gid } });
    expect(og.json.group.inviteCode).toBe(code);
    expect(og.json.members.some((m) => m.email)).toBe(true);
    expect((await call('a', 'GET', 'group', { query: { id: state.gid } })).json.members.some((m) => m.email)).toBe(false);
  });

  it('wishlists: validated, budget capped, private by default; draw blocked until everyone is ready', async () => {
    const q = { groupId: state.gid };
    const short = await call('a', 'PUT', 'wishlist', { body: { ...q, items: items(2) } }); // drafts may be saved short, but are not "complete"
    expect(short.json.complete).toBe(false);
    expect((await call('a', 'PUT', 'wishlist', { body: { ...q, items: [{ title: 'Big', price: 99999 }, ...items(2)] } })).status).toBe(400);
    expect((await call('a', 'PUT', 'wishlist', { body: { ...q, items: [{ title: 'Bad', price: 100, url: 'javascript:alert(1)' }, ...items(2)] } })).status).toBe(400);
    expect((await call('outsider', 'PUT', 'wishlist', { body: { ...q, items: items(3) } })).status).toBe(404);
    for (const k of ['a', 'b', 'c']) expect((await call(k, 'PUT', 'wishlist', { body: { ...q, items: items(3), about: 'I like tea' } })).status).toBe(200);
    expect((await call('org', 'POST', 'draw', { body: q })).status).toBe(409); // d has no wishlist yet
    expect((await call('a', 'POST', 'draw', { body: q })).status).toBe(404); // players cannot draw
    expect((await call('b', 'GET', 'wishlists', { query: q })).status).toBe(404); // visibility is "santa" only
    expect((await call('d', 'PUT', 'wishlist', { body: { ...q, items: items(3) } })).status).toBe(200);
  });

  it('draw: one loop, nobody sees anybody else\'s match, organizer-only sees nothing while it runs? (O may see)', async () => {
    const q = { groupId: state.gid };
    const d = await call('org', 'POST', 'draw', { body: q });
    expect(d.status).toBe(200);
    expect((await call('org', 'POST', 'draw', { body: q })).status).toBe(409); // cannot draw twice
    const rows = await db()`select giver_id, receiver_id from assignments where group_id = ${state.gid}`;
    expect(rows).toHaveLength(4);
    expect(new Set(rows.map((r) => r.receiver_id)).size).toBe(4);
    for (const k of ['a', 'b', 'c', 'd']) {
      const r = await call(k, 'GET', 'receiver', { query: q });
      expect(r.status).toBe(200);
      expect(r.json.receiver.ship.city).toBe('Bengaluru'); // Santa gets the address while the group runs
      expect(Object.keys(r.json.receiver)).toEqual(['name', 'ship']); // never an id
    }
    // pairings stay hidden from players during the game, even from the receiver's side of the chat
    for (const k of ['a', 'b', 'c', 'd']) expect((await call(k, 'GET', 'reveal', { query: q })).status).toBe(404);
    expect((await call('outsider', 'GET', 'receiver', { query: q })).status).toBe(404);
    // late wishlist edits are refused once the group runs (non-late joiners)
    expect((await call('a', 'PUT', 'wishlist', { body: { ...q, items: items(3) } })).status).toBe(409);
  });

  it('privacy: a receiver can read the chat only as "Your Santa"; the Santa id is never exposed', async () => {
    const q = { groupId: state.gid };
    const asg = await db()`select giver_id, receiver_id from assignments where group_id = ${state.gid}`;
    const keyOf = (id) => Object.keys(U).find((k) => U[k].id === id);
    const santa = keyOf(asg[0].giver_id), recv = keyOf(asg[0].receiver_id);
    expect((await call(santa, 'POST', 'messages', { body: { ...q, side: 'santa', body: 'hello <b>friend</b>' } })).status).toBe(200);
    const view = await call(recv, 'GET', 'messages', { query: { ...q, side: 'receiver' } });
    expect(view.json.peer).toBe('Your Santa');
    expect(JSON.stringify(view.json)).not.toContain(U[santa].id);
    expect((await call('outsider', 'GET', 'messages', { query: { ...q, side: 'santa' } })).status).toBe(404);
    expect((await call('outsider', 'GET', 'messages', { query: { ...q, side: 'receiver' } })).status).toBe(404);
    expect((await call(santa, 'POST', 'messages', { body: { ...q, side: 'santa', body: 'x'.repeat(501) } })).status).toBe(400);
    state.pair = { santa, recv };
  });

  it('purchases: proof must be a real image within budget; only the giver or a non-playing organizer can fetch it', async () => {
    const q = { groupId: state.gid };
    const { santa, recv } = state.pair;
    expect((await call(santa, 'POST', 'purchase', { body: { ...q, item: 'Mug', price: 900, proof: tinyPng } })).status).toBe(400); // over budget
    expect((await call(santa, 'POST', 'purchase', { body: { ...q, item: 'Mug', price: 300, proof: 'data:image/png;base64,AAAA' } })).status).toBe(400); // not a png
    expect((await call(santa, 'POST', 'purchase', { body: { ...q, item: 'Mug', price: 300, proof: tinyPng } })).status).toBe(200);
    expect((await call(recv, 'GET', 'purchase', { query: q })).json.purchase).toBeNull(); // receiver has their own (empty) purchase
    expect((await call(santa, 'GET', 'proof', { query: q })).status).toBe(200);
    expect((await call(recv, 'GET', 'proof', { query: q })).status).toBe(404);
    const [m] = await db()`select id from members where group_id = ${state.gid} and user_id = ${U[santa].id}`;
    expect((await call(recv, 'GET', 'proof', { query: { ...q, memberId: m.id } })).status).toBe(404); // players cannot use memberId
    expect((await call('org', 'GET', 'proof', { query: { ...q, memberId: m.id } })).status).toBe(200);
  });

  it('delivery and reveal: the last thank-you reveals pairings to players, and notifies once', async () => {
    const q = { groupId: state.gid };
    expect((await call('a', 'POST', 'delivery', { body: { ...q, thanks: 'x' } })).status).toBe(400);
    for (const k of ['a', 'b', 'c']) expect((await call(k, 'POST', 'delivery', { body: { ...q, thanks: 'Thank you so much!' } })).status).toBe(200);
    expect((await call('a', 'POST', 'delivery', { body: { ...q, thanks: 'Thank you again' } })).status).toBe(409); // once only
    expect((await call('a', 'GET', 'reveal', { query: q })).status).toBe(404);
    expect((await call('d', 'POST', 'delivery', { body: { ...q, thanks: 'Thank you!!' } })).json.status).toBe('revealed');
    const r = await call('a', 'GET', 'reveal', { query: q });
    expect(r.status).toBe(200);
    expect(r.json.pairs).toHaveLength(4);
    expect((await call('outsider', 'GET', 'reveal', { query: q })).status).toBe(404);
    const [{ n }] = await db()`select count(*)::int as n from notifications where group_id = ${state.gid} and kind = 'revealed'`;
    expect(n).toBe(4);
    expect((await call('a', 'GET', 'receiver', { query: q })).json.receiver.ship).toBeNull(); // address hidden once the game is over
  });

  // ---- second group: an organizer who also plays, wishlists visible to all, tasks, peeking, and dropout repair ----
  describe('organizer who plays (O+P), tasks, peek, dropout repair', () => {
    const g2 = {};
    const keyOf = (id) => Object.keys(U).find((k) => U[k].id === id);
    const pairsNow = async () => (await db()`select giver_id, receiver_id from assignments where group_id = ${g2.id}`).map((r) => [keyOf(r.giver_id), keyOf(r.receiver_id)]);

    it('set up: five players including the organizer, draw runs', async () => {
      await mkUser('e', 'P');
      const made = await call('opOrg', 'POST', 'groups', { body: { name: 'Family', budget: 1000 } });
      expect(made.status).toBe(201);
      g2.id = made.json.group.id;
      const [{ invite_code }] = await db()`select invite_code from groups where id = ${g2.id}`;
      expect((await call('opOrg', 'POST', 'settings', { body: { groupId: g2.id, wishlistVisibility: 'everyone' } })).status).toBe(200);
      for (const k of ['a', 'b', 'c', 'e']) expect((await call(k, 'POST', 'join', { body: { code: invite_code } })).status).toBe(200);
      for (const k of ['opOrg', 'a', 'b', 'c', 'e']) expect((await call(k, 'PUT', 'wishlist', { body: { groupId: g2.id, items: items(3) } })).status).toBe(200);
      // with "everyone", players read each other's lists but never their own through /wishlists
      const all = await call('b', 'GET', 'wishlists', { query: { groupId: g2.id } });
      expect(all.json.people).toHaveLength(4);
      expect((await call('opOrg', 'POST', 'draw', { body: { groupId: g2.id } })).status).toBe(200);
      expect(await pairsNow()).toHaveLength(5);
    });

    it('a playing organizer cannot see what others bought, nor their receipts, and not the pairings', async () => {
      const q = { groupId: g2.id };
      const p = (await pairsNow()).find(([giver]) => giver === 'a');
      expect((await call('a', 'POST', 'purchase', { body: { ...q, item: 'Secret teapot', price: 700, proof: tinyPng } })).status).toBe(200);
      const org = await call('opOrg', 'GET', 'group', { query: { id: g2.id } });
      const row = org.json.members.find((m) => m.name === 'Alice');
      expect(row.purchased).toBe(true); // that someone has bought is fine
      expect(row.item).toBeNull();
      expect(row.spent).toBeNull();
      expect(org.json.me.canSeeProofs).toBe(false);
      const [m] = await db()`select id from members where group_id = ${g2.id} and user_id = ${U.a.id}`;
      expect((await call('opOrg', 'GET', 'proof', { query: { ...q, memberId: m.id } })).status).toBe(404);
      expect((await call('opOrg', 'GET', 'reveal', { query: q })).status).toBe(404);
      expect(p).toBeTruthy();
    });

    it('peek: only your own receiver, alerts them once per 10 minutes, and never says who', async () => {
      const q = { groupId: g2.id };
      const [, recvKey] = (await pairsNow()).find(([giver]) => giver === 'b');
      const r1 = await call('b', 'POST', 'peek', { body: q });
      expect(r1.status).toBe(200);
      expect(r1.json.items).toHaveLength(3);
      await call('b', 'POST', 'peek', { body: q });
      const notes = await db()`select body from notifications where user_id = ${U[recvKey].id} and group_id = ${g2.id} and kind = 'peek'`;
      expect(notes).toHaveLength(1);
      expect(notes[0].body).not.toContain(U.b.id);
      expect((await call('outsider', 'POST', 'peek', { body: q })).status).toBe(404);
    });

    it('tasks: one open task at a time, completed only by the receiver through the one-time link', async () => {
      const q = { groupId: g2.id };
      const [, recvKey] = (await pairsNow()).find(([giver]) => giver === 'c');
      expect((await call('c', 'POST', 'tasks', { body: { ...q, side: 'santa', kind: 'nonsense' } })).status).toBe(400);
      expect((await call(recvKey, 'POST', 'tasks', { body: { ...q, side: 'receiver', kind: 'song' } })).status).toBe(403); // receivers cannot send tasks
      expect((await call('c', 'POST', 'tasks', { body: { ...q, side: 'santa', kind: 'song' } })).status).toBe(200);
      expect((await call('c', 'POST', 'tasks', { body: { ...q, side: 'santa', kind: 'snack' } })).status).toBe(409); // one at a time
      const [note] = await db()`select body from notifications where user_id = ${U[recvKey].id} and kind = 'task'`;
      const token = /\/task\/([A-Za-z0-9_-]+)/.exec(note.body)[1];
      expect((await call('c', 'GET', 'tasks', { query: { token } })).status).toBe(404); // the Santa cannot use the receiver's link
      expect((await call('outsider', 'PUT', 'tasks', { body: { token, answer: 'hi' } })).status).toBe(404);
      const done = await call(recvKey, 'PUT', 'tasks', { body: { token, answer: 'Blinding Lights' } });
      expect(done.status).toBe(200);
      expect(done.json.clue).toMatch(/Your Santa/);
      expect((await call(recvKey, 'PUT', 'tasks', { body: { token, answer: 'again' } })).status).toBe(409);
    });

    it('dropout repair: a player leaves, the loop stays valid, only affected people are reset', async () => {
      const q = { groupId: g2.id };
      const before = await pairsNow();
      const [m] = await db()`select id from members where group_id = ${g2.id} and user_id = ${U.e.id}`;
      expect((await call('outsider', 'DELETE', 'group-members', { query: { groupId: g2.id, memberId: m.id } })).status).toBe(404);
      expect((await call('e', 'DELETE', 'group-members', { query: { groupId: g2.id, memberId: m.id } })).status).toBe(200);
      const after = await pairsNow();
      expect(after).toHaveLength(4);
      expect(after.flat()).not.toContain('e');
      expect(new Set(after.map(([, r]) => r)).size).toBe(4);
      expect(after.every(([g, r]) => g !== r)).toBe(true);
      // a's purchase survives unless a's match changed
      const aBefore = before.find(([g]) => g === 'a')[1], aAfter = after.find(([g]) => g === 'a')[1];
      const [kept] = await db()`select count(*)::int as n from purchases where group_id = ${g2.id} and giver_id = ${U.a.id}`;
      expect(kept.n).toBe(aBefore === aAfter ? 1 : 0);
      // the person who left can no longer reach the group
      expect((await call('e', 'GET', 'group', { query: { id: g2.id } })).status).toBe(404);
      expect((await call('e', 'GET', 'receiver', { query: q })).status).toBe(404);
    });

    it('account deletion in a running group repairs it first, then removes the person', async () => {
      const before = (await pairsNow()).length;
      const r = await call('c', 'POST', 'account', { body: { confirmEmail: U.c.email } });
      expect(r.status).toBe(200);
      const after = await pairsNow();
      expect(after).toHaveLength(before - 1);
      expect(after.flat()).not.toContain('c');
      expect((await call('c', 'GET', 'me')).status).toBe(401); // the old cookie no longer maps to anyone
    });

    it('the organizer can cancel; nobody else can, and a cancelled group takes no more writes', async () => {
      const q = { groupId: g2.id };
      expect((await call('a', 'POST', 'cancel', { body: q })).status).toBe(404);
      expect((await call('opOrg', 'POST', 'cancel', { body: q })).status).toBe(200);
      const [recvKey] = (await pairsNow()).find(([g]) => g === 'a').slice(1);
      expect(recvKey).toBeTruthy();
      expect((await call('a', 'POST', 'messages', { body: { ...q, side: 'santa', body: 'hi' } })).status).toBe(409);
    });
  });

  describe('abuse limits and database hardening', () => {
    it('sign-in codes are limited per client address as well as per email', async () => {
      process.env.VERCEL = '';
      const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
      let limited = 0;
      for (let i = 0; i < 24; i++) {
        const r = await call(null, 'POST', 'auth/request', { body: { email: `bulk${i}-${tag}@e2e.test` }, headers: { 'x-forwarded-for': ip } });
        if (r.status === 429) limited++;
      }
      expect(limited).toBeGreaterThanOrEqual(4);
    });

    it('an organizer cannot send unlimited invitation emails by creating and cancelling groups', async () => {
      await mkUser('spammer', 'O');
      const mails = (n, tagx) => Array.from({ length: n }, (_, i) => `${tagx}${i}-${tag}@e2e.test`).join(' ');
      let sent = 0, refused = 0;
      for (let round = 0; round < 10; round++) {
        const g = await call('spammer', 'POST', 'groups', { body: { name: `Spam ${round}`, budget: 100 } });
        const r = await call('spammer', 'POST', 'group-members', { body: { groupId: g.json.group.id, emails: mails(20, `r${round}x`) } });
        if (r.status === 200) sent += r.json.added; else if (r.status === 429) refused++;
        await call('spammer', 'DELETE', 'group', { query: { id: g.json.group.id } });
      }
      expect(sent).toBeLessThanOrEqual(150);
      expect(refused).toBeGreaterThan(0);
    });

    it('every table has row level security, and the Supabase API roles hold no privileges', async () => {
      const open = await db()`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`;
      expect(open.map((r) => r.tablename)).toEqual([]);
      const leaks = await db()`select grantee, table_name from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated')`;
      expect(leaks).toEqual([]);
    });
  });

  describe('concurrency', () => {
    it('parallel wishlist saves never leave duplicates or more than the maximum', async () => {
      await mkUser('racer', 'P');
      const [g] = await db()`insert into groups (name, kind, budget, organizer_id, invite_code, min_size, max_size) values ('Race', 'private', 500, ${U.org.id}, ${'RACE' + tag.toUpperCase().replace(/[^A-Z0-9]/g, 'X')}, 3, 30) returning id`;
      await db()`insert into members (group_id, user_id, email, status, joined_at) values (${g.id}, ${U.racer.id}, ${U.racer.email}, 'joined', now())`;
      const save = () => call('racer', 'PUT', 'wishlist', { body: { groupId: g.id, items: items(5) } });
      const out = await Promise.all(Array.from({ length: 8 }, save));
      expect(out.every((r) => r.status === 200)).toBe(true);
      const [{ n }] = await db()`select count(*)::int as n from wishlist_items where group_id = ${g.id} and user_id = ${U.racer.id}`;
      expect(n).toBe(5);
    });

    it('parallel invitations of the same address do not crash', async () => {
      const [g] = await db()`insert into groups (name, kind, budget, organizer_id, invite_code, min_size, max_size) values ('Dup', 'private', 500, ${U.org.id}, ${'DUPE' + tag.toUpperCase().replace(/[^A-Z0-9]/g, 'X')}, 3, 30) returning id`;
      await db()`insert into members (group_id, user_id, email, status, is_organizer, is_participant, joined_at) values (${g.id}, ${U.org.id}, ${U.org.email}, 'joined', true, false, now())`;
      const out = await Promise.all(Array.from({ length: 4 }, () => call('org', 'POST', 'group-members', { body: { groupId: g.id, emails: `dup-${tag}@e2e.test` } })));
      expect(out.map((r) => r.status).every((s) => s === 200)).toBe(true);
      const [{ n }] = await db()`select count(*)::int as n from members where group_id = ${g.id} and lower(email) = ${`dup-${tag}@e2e.test`}`;
      expect(n).toBe(1);
    });
  });

  describe('scheduled job and public pools', () => {
    it('the daily job only answers to the cron secret', async () => {
      process.env.CRON_SECRET = 'cron-secret-for-tests';
      expect((await call(null, 'GET', 'cron-tick')).status).toBe(401);
      expect((await call(null, 'GET', 'cron-tick', { headers: { authorization: 'Bearer nope' } })).status).toBe(401);
      expect((await call('a', 'GET', 'cron-tick')).status).toBe(401); // a signed-in user is not the scheduler
      const ok = await call(null, 'GET', 'cron-tick', { headers: { authorization: 'Bearer cron-secret-for-tests' } });
      expect(ok.status).toBe(200);
      expect(ok.json.ok).toBe(true);
      delete process.env.CRON_SECRET;
      expect((await call(null, 'GET', 'cron-tick', { headers: { authorization: 'Bearer ' } })).status).toBe(401); // unset secret never matches an empty one
    });

    it('a player joins a public pool once, and pool lists show only counts', async () => {
      await mkUser('pooler', 'P');
      const j = await call('pooler', 'POST', 'pools', { body: { tier: 500 } });
      expect(j.status).toBe(200);
      expect((await call('pooler', 'POST', 'pools', { body: { tier: 500 } })).json.already).toBe(true);
      expect((await call('pooler', 'POST', 'pools', { body: { tier: 123 } })).status).toBe(400);
      const list = await call('pooler', 'GET', 'pools');
      expect(list.json.tiers.find((t) => t.tier === 500).joinedGroupId).toBe(j.json.groupId);
      const g = await call('pooler', 'GET', 'group', { query: { id: j.json.groupId } });
      expect(g.json.group.inviteCode).toBeNull();
    });
  });
});

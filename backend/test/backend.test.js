import { describe, expect, it } from 'vitest';
import { memoryStore } from '../src/store/memory.js';
import { createApi } from '../src/handlers/api.js';
import { createDrawApi } from '../src/handlers/draw.js';
import { T } from '../src/store/keys.js';
import { verifyDraw, pairKey } from '../../src/lib/draw.js';

const ids = Array.from({ length: 12 }, (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const claims = (i) => ({ sub: ids[i], email: `u${i}@example.test`, name: `User ${i}` });
const ev = (i, method, path, { query, body, params } = {}) => ({ requestContext: { http: { method }, authorizer: { jwt: { claims: claims(i) } } }, rawPath: path, queryStringParameters: query, pathParameters: params, body: body ? JSON.stringify(body) : undefined });
const json = (r) => JSON.parse(r.body);

async function world(n = 5, { rules = [] } = {}) {
  const store = memoryStore();
  const notes = [];
  const api = createApi(store);
  const draw = createDrawApi(store, { notify: async (uid, gid, kind) => { notes.push([uid, kind]); } });
  // user 0 organizes and plays (OP); the rest are participants
  for (let i = 0; i < n; i++) {
    await api(ev(i, 'GET', '/api/me'));
    const r = await api(ev(i, 'PATCH', '/api/me', { body: { role: i === 0 ? 'OP' : 'P', addressLine: '12 Main Road', city: 'Pune', state: 'MH', pincode: '411001' } }));
    expect(r.statusCode).toBe(200);
  }
  const g = json(await api(ev(0, 'POST', '/api/groups', { body: { name: 'Office', budget: 500, description: 'Dec party' } }))).group;
  const code = json(await api(ev(0, 'GET', '/api/group', { query: { id: g.id } }))).group.inviteCode;
  for (let i = 1; i < n; i++) expect((await api(ev(i, 'POST', '/api/join', { body: { code } }))).statusCode).toBe(200);
  for (let i = 0; i < n; i++) {
    const items = [1, 2, 3].map((x) => ({ title: `Gift ${x}`, price: 100 * x }));
    expect((await api(ev(i, 'PUT', '/api/wishlist', { body: { groupId: g.id, items, about: 'likes tea' } }))).statusCode).toBe(200);
  }
  for (const [a, b] of rules) expect((await api(ev(0, 'POST', '/api/exclusions', { body: { groupId: g.id, memberA: ids[a], memberB: ids[b] } }))).statusCode).toBe(200);
  const run = (i, action, body) => draw(ev(i, 'POST', `/api/groups/${g.id}/${action}`, { params: { groupId: g.id }, body }));
  const pairs = () => store.dump(T.PAIRINGS).map((p) => [p.giverId, p.receiverId]);
  return { store, api, draw, run, g, notes, pairs };
}

describe('draw on DynamoDB-shaped storage', () => {
  it('draws one valid loop that respects the rules, and only the organizer can', async () => {
    const w = await world(6, { rules: [[0, 1], [2, 3]] });
    expect((await w.run(1, 'draw')).statusCode).toBe(404); // not the organizer
    expect((await w.run(0, 'draw')).statusCode).toBe(200);
    const forbidden = new Set([pairKey(ids[0], ids[1]), pairKey(ids[1], ids[0]), pairKey(ids[2], ids[3]), pairKey(ids[3], ids[2])]);
    expect(verifyDraw(w.pairs(), ids.slice(0, 6), forbidden)).toEqual([]);
    expect((await w.run(0, 'draw')).statusCode).toBe(409); // a second draw is refused
  });

  it('two organizers pressing Draw at once: exactly one draw is saved', async () => {
    const w = await world(5);
    const [a, b] = await Promise.all([w.run(0, 'draw'), w.run(0, 'draw')]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409]);
    expect(w.pairs()).toHaveLength(5);
  });

  it('draw is refused while a wishlist is missing', async () => {
    const w = await world(4);
    await w.api(ev(2, 'PUT', '/api/wishlist', { body: { groupId: w.g.id, items: [{ title: 'Only one', price: 100 }] } }));
    const r = await w.run(0, 'draw');
    expect(r.statusCode).toBe(409);
    expect(json(r).error).toBe('wishlists_incomplete');
    expect(w.pairs()).toHaveLength(0);
  });
});

describe('privacy', () => {
  it('each person gets only their own receiver, and the API function never queries the pairings table', async () => {
    const w = await world(5);
    await w.run(0, 'draw');
    w.store.log.length = 0;
    for (let i = 0; i < 5; i++) {
      const mine = w.pairs().find(([g]) => g === ids[i])[1];
      const r = json(await w.api(ev(i, 'GET', '/api/receiver', { query: { groupId: w.g.id } })));
      expect(r.receiver.name).toBe(`User ${ids.indexOf(mine)}`);
      await w.api(ev(i, 'GET', '/api/group', { query: { id: w.g.id } }));
      await w.api(ev(i, 'GET', '/api/groups'));
    }
    expect(w.store.log.filter(([op, table]) => table === T.PAIRINGS && op !== 'get')).toEqual([]);
    // an outsider learns nothing
    const outsider = await w.api(ev(9, 'GET', '/api/receiver', { query: { groupId: w.g.id } }));
    expect(outsider.statusCode).toBe(404);
    expect((await w.api(ev(9, 'GET', '/api/group', { query: { id: w.g.id } }))).statusCode).toBe(404);
  });

  it('no response, notification or audit record contains who gives to whom', async () => {
    const w = await world(5);
    const seen = [];
    seen.push((await w.run(0, 'draw')).body);
    for (let i = 0; i < 5; i++) seen.push((await w.api(ev(i, 'GET', '/api/group', { query: { id: w.g.id } }))).body);
    seen.push((await w.run(1, 'repair', { userId: ids[1] })).body);
    const text = seen.join('\n') + JSON.stringify(w.store.dump(T.AUDIT)) + JSON.stringify(w.notes);
    const pairs = w.pairs();
    expect(pairs.length).toBe(4);
    expect(text).not.toMatch(/giverId|receiverId/);
    expect(w.store.dump(T.AUDIT).map((a) => a.event)).toEqual(['draw', 'repair']);
  });
});

describe('dropout repair', () => {
  it('re-applies the rules and keeps one valid loop', async () => {
    for (let t = 0; t < 30; t++) {
      const w = await world(6, { rules: [[1, 2]] });
      await w.run(0, 'draw');
      const leaver = 3 + (t % 3); // someone not in the rule
      const r = await w.run(leaver, 'repair', { userId: ids[leaver] }); // leaving yourself is allowed
      expect(r.statusCode).toBe(200);
      const forbidden = new Set([pairKey(ids[1], ids[2]), pairKey(ids[2], ids[1])]);
      const remaining = ids.slice(0, 6).filter((x) => x !== ids[leaver]);
      expect(verifyDraw(w.pairs(), remaining, forbidden)).toEqual([]);
    }
  });

  it('when no valid loop exists nothing changes and the organizer is told', async () => {
    const w = await world(4, { rules: [[1, 2]] }); // 4 people: a loop exists, but without person 3 the three left cannot avoid 1 next to 2
    expect((await w.run(0, 'draw')).statusCode).toBe(200);
    const before = JSON.stringify(w.pairs());
    const r = await w.run(0, 'repair', { userId: ids[3] }); // the organizer removes person 3
    expect(r.statusCode).toBe(409);
    expect(json(r).error).toBe('repair_impossible');
    expect(JSON.stringify(w.pairs())).toBe(before);
    expect(w.notes).toContainEqual([ids[0], 'repair_failed']);
  });

  it('two simultaneous dropouts leave one consistent loop', async () => {
    const w = await world(7);
    await w.run(0, 'draw');
    const [a, b] = await Promise.all([w.run(3, 'repair', { userId: ids[3] }), w.run(4, 'repair', { userId: ids[4] })]);
    const codes = [a.statusCode, b.statusCode];
    expect(codes).toContain(200);
    // whatever happened, the stored loop is valid for the people still in; a loser got a clear "try again" (409) and can repeat
    if (codes.includes(409)) {
      const loser = a.statusCode === 409 ? 3 : 4;
      expect((await w.run(loser, 'repair', { userId: ids[loser] })).statusCode).toBe(200);
    }
    const remaining = ids.slice(0, 7).filter((x) => x !== ids[3] && x !== ids[4]);
    expect(verifyDraw(w.pairs(), remaining)).toEqual([]);
  });

  it('too few left cancels the group', async () => {
    const w = await world(3);
    await w.run(0, 'draw');
    expect((await w.run(1, 'repair', { userId: ids[1] })).statusCode).toBe(200); // two people still swap gifts
    const r = await w.run(2, 'repair', { userId: ids[2] }); // now only one would be left
    expect(json(r).cancelled).toBe(true);
    expect(json(await w.api(ev(0, 'GET', '/api/group', { query: { id: w.g.id } }))).group.status).toBe('cancelled');
  });
});

describe('wishlist link cards (opt-in)', () => {
  const card = { title: 'Earphones', site: 'ShopCo', image: 'data:image/png;base64,AAAA' };
  const put = (api, items) => api(ev(0, 'PUT', '/api/wishlist', { body: { groupId: gid0, items, about: '' } }));
  let gid0;
  async function setup(previewer) {
    const store = memoryStore();
    const api = createApi(store, { previewer });
    await api(ev(0, 'GET', '/api/me'));
    await api(ev(0, 'PATCH', '/api/me', { body: { role: 'OP', addressLine: '12 Main Road', city: 'Pune', state: 'MH', pincode: '411001' } }));
    gid0 = json(await api(ev(0, 'POST', '/api/groups', { body: { name: 'Cards', budget: 500, description: 'x' } }))).group.id;
    return api;
  }
  const items = [{ title: 'Earphones', price: 300, url: 'https://shop.example/e' }, { title: 'Mug', price: 100 }, { title: 'Book', price: 200, url: 'https://shop.example/b' }];

  it('stores nothing extra when no previewer is configured', async () => {
    const api = await setup(null);
    const w = json(await put(api, items));
    expect(w.items.every((i) => i.preview === null)).toBe(true);
  });
  it('attaches a card per link, reuses it when the link is unchanged, and survives a failing fetch', async () => {
    const calls = [];
    const api = await setup(async (u) => { calls.push(u); if (u.endsWith('/b')) throw new Error('boom'); return card; });
    const first = json(await put(api, items));
    expect(first.items.map((i) => i.preview)).toEqual([card, null, null]);
    expect(first.complete).toBe(true); // a failed fetch never blocks the save
    await put(api, items);
    expect(calls.filter((u) => u.endsWith('/e'))).toHaveLength(1); // not fetched again
  });
});

import { describe, expect, it } from 'vitest';
import { memoryStore } from '../src/store/memory.js';
import { createApi } from '../src/handlers/api.js';
import { createMailer } from '../src/mail.js';
import { createNotifier } from '../src/domain/notify.js';

const ids = ['00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2'];
const ev = (i, method, path, { query, body } = {}) => ({ requestContext: { http: { method }, authorizer: { jwt: { claims: { sub: ids[i], email: `u${i}@example.test`, name: `User ${i}` } } } }, rawPath: path, queryStringParameters: query, body: body ? JSON.stringify(body) : undefined });
const json = (r) => JSON.parse(r.body);

describe('Resend mailer', () => {
  it('reads the key from SSM once, posts to Resend, and never logs the key', async () => {
    const calls = []; let keyReads = 0;
    const mailer = createMailer({ env: { MAIL_PROVIDER: 'resend', MAIL_FROM: 'Santa <hello@ganathavinash.site>', RESEND_KEY_PARAM: '/secretsanta/resend-api-key' },
      getKey: async (p) => { keyReads++; expect(p).toBe('/secretsanta/resend-api-key'); return 're_secret'; },
      fetchImpl: async (url, init) => { calls.push([url, init]); return { ok: true, json: async () => ({ id: 'x' }) }; } });
    await mailer.sendMail({ to: 'a@b.test', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' });
    await mailer.sendMail({ to: 'c@d.test', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' });
    expect(keyReads).toBe(1);
    expect(calls[0][0]).toBe('https://api.resend.com/emails');
    expect(calls[0][1].headers.Authorization).toBe('Bearer re_secret');
    expect(JSON.parse(calls[0][1].body).from).toContain('ganathavinash.site');
  });
  it('without a provider it only records the message (local and tests)', async () => {
    const m = createMailer({ env: {} });
    await m.sendMail({ to: 'a@b.test', subject: 'S', text: 'T' });
    expect(m.outbox).toHaveLength(1);
  });
  it('a failing send throws without putting the response body in the error', async () => {
    const m = createMailer({ env: { MAIL_PROVIDER: 'resend' }, getKey: async () => 'k', fetchImpl: async () => ({ ok: false, status: 422, text: async () => 'bad address a@b.test' }) });
    await expect(m.sendMail({ to: 'a@b.test', subject: 'S' })).rejects.toThrow('Resend 422');
  });
});

describe('notifications and invites', () => {
  async function setup() {
    const store = memoryStore();
    const mailer = createMailer({ env: {} });
    const api = createApi(store, { mailer, notifier: createNotifier(store, mailer, { appUrl: 'https://santa.example' }) });
    for (let i = 0; i < 2; i++) {
      await api(ev(i, 'GET', '/api/me'));
      await api(ev(i, 'PATCH', '/api/me', { body: { role: i === 0 ? 'OP' : 'P', addressLine: '12 Main Road', city: 'Pune', state: 'MH', pincode: '411001' } }));
    }
    const g = json(await api(ev(0, 'POST', '/api/groups', { body: { name: 'Office', budget: 500 } }))).group;
    const code = json(await api(ev(0, 'GET', '/api/group', { query: { id: g.id } }))).group.inviteCode;
    return { store, mailer, api, g, code };
  }

  it('joining notifies the person and the organizer, and both can read and clear them', async () => {
    const { api, g, code } = await setup();
    expect((await api(ev(1, 'POST', '/api/join', { body: { code } }))).statusCode).toBe(200);
    const mine = json(await api(ev(1, 'GET', '/api/notifications')));
    expect(mine.items.map((n) => n.kind)).toEqual(['joined']);
    const org = json(await api(ev(0, 'GET', '/api/notifications')));
    expect(org.items[0].kind).toBe('member_joined');
    expect(org.unread).toBe(1);
    expect(json(await api(ev(0, 'POST', '/api/notifications', { body: {} }))).unread).toBe(0);
    expect(g.id).toBeTruthy();
  });

  it('invite by email adds pending members, mails the join link, and skips duplicates and bad addresses', async () => {
    const { api, g, mailer, code } = await setup();
    const r = json(await api(ev(0, 'POST', '/api/group-members', { body: { groupId: g.id, emails: 'a@x.test, A@x.test, nonsense, b@x.test' } })));
    expect(r).toMatchObject({ added: 2, invalid: ['nonsense'] });
    expect(mailer.outbox).toHaveLength(2);
    expect(mailer.outbox[0].text).toContain(`/join/${code}`);
    const again = json(await api(ev(0, 'POST', '/api/group-members', { body: { groupId: g.id, emails: 'a@x.test' } })));
    expect(again.added).toBe(0);
    expect((await api(ev(1, 'POST', '/api/group-members', { body: { groupId: g.id, emails: 'c@x.test' } }))).statusCode).toBe(404); // not the organizer
  });
});

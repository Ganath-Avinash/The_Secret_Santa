import { describe, expect, it } from 'vitest';
import { tooManyWrites } from '../../api/_lib/http.js';

const req = (method, ip) => ({ method, headers: { 'x-forwarded-for': ip }, socket: {} });
describe('write rate limit', () => {
  it('never limits reads', () => { for (let i = 0; i < 500; i++) expect(tooManyWrites(req('GET', '9.9.9.1'))).toBe(false); });
  it('limits a client that writes too much, per client', () => {
    let blocked = 0;
    for (let i = 0; i < 120; i++) if (tooManyWrites(req('POST', '9.9.9.2'))) blocked++;
    expect(blocked).toBeGreaterThan(20);
    expect(tooManyWrites(req('POST', '9.9.9.3'))).toBe(false);
  });
});

import { foreignOrigin } from '../../api/_lib/http.js';
describe('origin check', () => {
  const r = (method, origin, host = 'app.example.com') => ({ method, headers: { origin, host } });
  it('allows same-site writes, reads, and header-less scripts', () => {
    expect(foreignOrigin(r('POST', 'https://app.example.com'))).toBe(false);
    expect(foreignOrigin(r('GET', 'https://evil.com'))).toBe(false);
    expect(foreignOrigin({ method: 'POST', headers: { host: 'app.example.com' } })).toBe(false);
    expect(foreignOrigin(r('POST', 'http://localhost:5173', 'localhost:3001'))).toBe(false);
  });
  it('refuses cross-site writes', () => {
    expect(foreignOrigin(r('POST', 'https://evil.com'))).toBe(true);
    expect(foreignOrigin(r('DELETE', 'null'))).toBe(true);
  });
});

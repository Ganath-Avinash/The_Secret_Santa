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

import { describe, it, expect } from 'vitest';
import { generateCode, hashCode, codeMatches, isEmail, isCode, normalizeEmail } from './otp.js';

const S = 'test-secret';
describe('otp', () => {
  it('generates 6 digit codes', () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });
  it('matches only the right code and email', () => {
    const h = hashCode('123456', 'A@x.com', S);
    expect(codeMatches('123456', 'a@x.com', h, S)).toBe(true);
    expect(codeMatches('123457', 'a@x.com', h, S)).toBe(false);
    expect(codeMatches('123456', 'b@x.com', h, S)).toBe(false);
    expect(codeMatches('123456', 'a@x.com', 'zz', S)).toBe(false);
  });
  it('validates input shapes', () => {
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(isEmail('a b@c.com')).toBe(false);
    expect(isCode('012345')).toBe(true);
    expect(isCode('12345')).toBe(false);
    expect(isCode('abcdef')).toBe(false);
    expect(normalizeEmail('  Foo@Bar.COM ')).toBe('foo@bar.com');
  });
});

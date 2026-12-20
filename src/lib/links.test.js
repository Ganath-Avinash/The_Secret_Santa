import { describe, expect, it } from 'vitest';
import { sameSite } from './links.js';

describe('sameSite', () => {
  const me = 'https://santa.example.com';
  it('accepts links to this site, including task links', () => {
    expect(sameSite('https://santa.example.com/task/abc_DEF-123', me)).toBe(true);
    expect(sameSite('https://santa.example.com', me)).toBe(true);
  });
  it('rejects other sites, look-alikes and non-links', () => {
    expect(sameSite('https://evil.example/task/abc', me)).toBe(false);
    expect(sameSite('https://santa.example.com.evil.example/x', me)).toBe(false);
    expect(sameSite('https://santa.example.com@evil.example/x', me)).toBe(false);
    expect(sameSite('http://santa.example.com/x', me)).toBe(false);
    expect(sameSite('javascript:alert(1)', me)).toBe(false);
    expect(sameSite('not a url', me)).toBe(false);
  });
});

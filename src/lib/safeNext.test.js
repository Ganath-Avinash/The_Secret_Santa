import { describe, expect, it } from 'vitest';
import { safeNext } from './safeNext.js';

describe('safeNext', () => {
  it('keeps normal in-site destinations, including a group query from an email link', () => {
    expect(safeNext('/group/3f2a', '/x')).toBe('/group/3f2a');
    expect(safeNext('/wishlist?group=0b0c6f0e-4d7c-4f3b-9a55-0d4d8f6f2c11', '/x')).toBe('/wishlist?group=0b0c6f0e-4d7c-4f3b-9a55-0d4d8f6f2c11');
    expect(safeNext('/task/abc_DEF-123', '/x')).toBe('/task/abc_DEF-123');
  });
  it('refuses anything that could leave the site', () => {
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', '/a?next=https://evil.example', '/a#x', '', null, undefined, '/%2f%2fevil.example', '/a b']) {
      expect(safeNext(bad, '/x')).toBe('/x');
    }
  });
});

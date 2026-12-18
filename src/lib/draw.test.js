import { describe, expect, it } from 'vitest';
import { makeAssignments } from './draw.js';

describe('makeAssignments', () => {
  it('is a derangement and one-to-one for many sizes', () => {
    for (const n of [2, 3, 4, 7, 20, 30]) {
      for (let t = 0; t < 50; t++) {
        const ids = Array.from({ length: n }, (_, i) => 'u' + i);
        const pairs = makeAssignments(ids);
        expect(pairs.every(([g, r]) => g !== r)).toBe(true);
        expect(new Set(pairs.map((p) => p[0])).size).toBe(n);
        expect(new Set(pairs.map((p) => p[1])).size).toBe(n);
      }
    }
  });
  it('rejects fewer than two', () => { expect(() => makeAssignments(['a'])).toThrow(); });
});

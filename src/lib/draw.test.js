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

describe('makeAssignments with rules', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  const both = (x, y) => [`${x}>${y}`, `${y}>${x}`];
  it('never produces a forbidden pair and stays one loop', () => {
    const forbidden = new Set([...both('a', 'b'), ...both('c', 'd'), ...both('e', 'f')]);
    for (let t = 0; t < 200; t++) {
      const pairs = makeAssignments(ids, Math.random, forbidden);
      expect(pairs.some(([g, r]) => forbidden.has(`${g}>${r}`))).toBe(false);
      const next = new Map(pairs); let at = 'a'; const seen = new Set();
      while (!seen.has(at)) { seen.add(at); at = next.get(at); }
      expect(seen.size).toBe(ids.length);
    }
  });
  it('finds a loop when a plain shuffle almost never would', () => {
    // 8 people, each may only give to the next person in line (one loop exists).
    const line = Array.from({ length: 8 }, (_, i) => 'p' + i);
    const forbidden = new Set();
    for (const g of line) for (const r of line) if (g !== r && r !== line[(line.indexOf(g) + 1) % 8]) forbidden.add(`${g}>${r}`);
    const pairs = makeAssignments(line, Math.random, forbidden);
    expect(pairs).not.toBeNull();
    expect(pairs.every(([g, r]) => r === line[(line.indexOf(g) + 1) % 8])).toBe(true);
  });
  it('returns null when the rules make a draw impossible', () => {
    const forbidden = new Set([...both('a', 'b'), ...both('a', 'c')]); // a can only be matched with nobody in a 3-person group
    expect(makeAssignments(['a', 'b', 'c'], Math.random, forbidden)).toBeNull();
  });
});

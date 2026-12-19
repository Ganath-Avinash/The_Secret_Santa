import { describe, expect, it } from 'vitest';
import { makeAssignments, repairRing, verifyDraw, pairKey } from './draw.js';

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

describe('verifyDraw', () => {
  const ids = ['a', 'b', 'c'];
  it('accepts a valid loop', () => { expect(verifyDraw([['a', 'b'], ['b', 'c'], ['c', 'a']], ids)).toEqual([]); });
  it('flags self, duplicates, excluded pairs and missing people', () => {
    expect(verifyDraw([['a', 'a'], ['b', 'c'], ['c', 'b']], ids)).toContain('self');
    expect(verifyDraw([['a', 'b'], ['b', 'b'], ['c', 'a']], ids)).toContain('two_givers');
    expect(verifyDraw([['a', 'b'], ['b', 'c'], ['c', 'a']], ids, new Set([pairKey('a', 'b')]))).toContain('excluded_pair');
    expect(verifyDraw([['a', 'b'], ['b', 'a']], ids)).toContain('not_one_to_one');
  });
});

describe('repairRing (dropout repair keeps the rules)', () => {
  const both = (x, y) => [pairKey(x, y), pairKey(y, x)];
  it('plain case: the leaver\'s Santa takes the leaver\'s receiver and nobody else changes', () => {
    const r = repairRing([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']], 'b');
    expect(r.tier).toBe(1);
    expect(new Map(r.pairs).get('a')).toBe('c');
    expect(new Map(r.pairs).get('c')).toBe('d');
  });
  it('never creates an excluded pair when the simple fix would, and the result is one valid loop', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const forbidden = new Set(both('a', 'c'));
    for (let t = 0; t < 300; t++) {
      const start = makeAssignments(ids, Math.random, forbidden);
      const leaver = ids[t % ids.length];
      const r = repairRing(start, leaver, forbidden);
      expect(r).not.toBeNull();
      const remaining = ids.filter((x) => x !== leaver);
      expect(verifyDraw(r.pairs, remaining, forbidden)).toEqual([]);
      const next = new Map(r.pairs); let at = remaining[0]; let n = 0;
      do { at = next.get(at); n++; } while (at !== remaining[0] && n < 20);
      expect(n).toBe(remaining.length);
    }
  });
  it('returns null (keep the current draw) when no valid loop remains', () => {
    // a-b-c ring; after c leaves, a and b must give to each other but are excluded.
    expect(repairRing([['a', 'b'], ['b', 'c'], ['c', 'a']], 'c', new Set(both('a', 'b')))).toBeNull();
  });
  it('is random-safe over many sizes and rule sets', () => {
    for (let t = 0; t < 500; t++) {
      const n = 4 + (t % 8);
      const ids = Array.from({ length: n }, (_, i) => 'u' + i);
      const forbidden = new Set();
      for (let k = 0; k < 3; k++) { const x = ids[(t + k) % n], y = ids[(t * 3 + k + 2) % n]; if (x !== y) both(x, y).forEach((s) => forbidden.add(s)); }
      const start = makeAssignments(ids, Math.random, forbidden);
      if (!start) continue;
      const leaver = ids[(t * 7) % n];
      const r = repairRing(start, leaver, forbidden);
      if (r) expect(verifyDraw(r.pairs, ids.filter((x) => x !== leaver), forbidden)).toEqual([]);
    }
  });
});

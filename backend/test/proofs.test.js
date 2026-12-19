// Phase 17 proof of "the hard part": the draw is always valid, and it only says "impossible" when it truly is.
import { describe, expect, it } from 'vitest';
import { makeAssignments, verifyDraw, repairRing, pairKey } from '../../src/lib/draw.js';

// small seeded random so a failure can be replayed
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

// brute force: is there any single loop through everyone that avoids the forbidden pairs? (n <= 7)
function loopExists(ids, forbidden) {
  const ok = (g, r) => g !== r && !forbidden.has(pairKey(g, r));
  const [first, ...rest] = ids;
  const go = (cur, left) => (left.length === 0 ? ok(cur, first) : left.some((n, i) => ok(cur, n) && go(n, left.filter((_, j) => j !== i))));
  return go(first, rest);
}

describe('proof: valid draw', () => {
  it('10,000 random groups with random rules: every draw is one-to-one, no self, no rule broken', () => {
    const rand = seeded(7);
    let drawn = 0;
    for (let t = 0; t < 10_000; t++) {
      const n = 2 + Math.floor(rand() * 14);
      const ids = Array.from({ length: n }, (_, i) => `u${i}`);
      const forbidden = new Set();
      const rules = Math.floor(rand() * n);
      for (let k = 0; k < rules; k++) {
        const a = ids[Math.floor(rand() * n)], b = ids[Math.floor(rand() * n)];
        if (a !== b) { forbidden.add(pairKey(a, b)); forbidden.add(pairKey(b, a)); }
      }
      const pairs = makeAssignments(ids, rand, forbidden);
      if (!pairs) continue;
      drawn++;
      expect(verifyDraw(pairs, ids, forbidden)).toEqual([]);
      expect(new Set(pairs.map(([g]) => g)).size).toBe(n); // everyone gives once
      expect(new Set(pairs.map(([, r]) => r)).size).toBe(n); // everyone receives once
    }
    expect(drawn).toBeGreaterThan(5000); // most random groups are drawable
  });

  it('says "impossible" only when no valid loop exists (checked by brute force on small groups)', () => {
    const rand = seeded(11);
    for (let t = 0; t < 1500; t++) {
      const n = 3 + Math.floor(rand() * 5);
      const ids = Array.from({ length: n }, (_, i) => `u${i}`);
      const forbidden = new Set();
      for (let k = 0; k < n; k++) {
        const a = ids[Math.floor(rand() * n)], b = ids[Math.floor(rand() * n)];
        if (a !== b) { forbidden.add(pairKey(a, b)); forbidden.add(pairKey(b, a)); }
      }
      const pairs = makeAssignments(ids, rand, forbidden);
      expect(pairs !== null).toBe(loopExists(ids, forbidden));
    }
  });
});

describe('proof: dropout repair', () => {
  it('after any single dropout the result is valid for the rest, and most pairs are unchanged', () => {
    const rand = seeded(23);
    let repaired = 0;
    for (let t = 0; t < 3000; t++) {
      const n = 4 + Math.floor(rand() * 10);
      const ids = Array.from({ length: n }, (_, i) => `u${i}`);
      const forbidden = new Set();
      for (let k = 0; k < 2; k++) {
        const a = ids[Math.floor(rand() * n)], b = ids[Math.floor(rand() * n)];
        if (a !== b) { forbidden.add(pairKey(a, b)); forbidden.add(pairKey(b, a)); }
      }
      const start = makeAssignments(ids, rand, forbidden);
      if (!start) continue;
      const leaver = ids[Math.floor(rand() * n)];
      const r = repairRing(start, leaver, forbidden, rand);
      if (!r) continue;
      repaired++;
      const rest = ids.filter((x) => x !== leaver);
      expect(verifyDraw(r.pairs, rest, forbidden)).toEqual([]);
      const before = new Set(start.map(([g, x]) => pairKey(g, x)));
      const kept = r.pairs.filter(([g, x]) => before.has(pairKey(g, x))).length;
      expect(kept).toBeGreaterThanOrEqual(n - 4); // only the people next to the leaver (or a local swap) change
    }
    expect(repaired).toBeGreaterThan(1500);
  });
});

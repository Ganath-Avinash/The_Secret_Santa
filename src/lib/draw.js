// One-to-one draw as a single loop: every person gives once and receives once, nobody draws themselves, and (because it is one
// loop) the quiet dropout repair can always close the gap. `forbidden` is an optional Set of "giverId>receiverId" strings that must not occur.
// A plain shuffle is tried first; if the rules rule it out, a randomised depth-first search finds a loop that obeys them.
export const pairKey = (giver, receiver) => `${giver}>${receiver}`;

export function makeAssignments(ids, rand = Math.random, forbidden = new Set()) {
  if (ids.length < 2) throw new Error('need_two');
  const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ok = (g, r) => g !== r && !forbidden.has(pairKey(g, r));

  for (let t = 0; t < 30; t++) {
    const a = shuffle(ids);
    if (a.every((g, i) => ok(g, a[(i + 1) % a.length]))) return a.map((g, i) => [g, a[(i + 1) % a.length]]);
  }

  // Search for a Hamiltonian loop, starting from a random person; a step budget keeps the worst case bounded.
  const start = shuffle(ids)[0];
  const path = [start];
  const used = new Set([start]);
  let steps = 0;
  const go = () => {
    if (path.length === ids.length) return ok(path[path.length - 1], start);
    if (++steps > 200000) return false;
    const last = path[path.length - 1];
    for (const n of shuffle(ids)) {
      if (used.has(n) || !ok(last, n)) continue;
      path.push(n); used.add(n);
      if (go()) return true;
      path.pop(); used.delete(n);
    }
    return false;
  };
  if (!go()) return null;
  return path.map((g, i) => [g, path[(i + 1) % path.length]]);
}

// Checks a finished draw before anything is saved or published. Returns a list of problems (empty = valid):
// everybody gives once and receives once, nobody draws themselves, and no pair the organizer excluded appears.
export function verifyDraw(pairs, ids, forbidden = new Set()) {
  const problems = [];
  const want = new Set(ids);
  const givers = new Set();
  const receivers = new Set();
  for (const [g, r] of pairs) {
    if (!want.has(g) || !want.has(r)) problems.push('unknown_person');
    if (g === r) problems.push('self');
    if (forbidden.has(pairKey(g, r))) problems.push('excluded_pair');
    if (givers.has(g)) problems.push('two_receivers');
    if (receivers.has(r)) problems.push('two_givers');
    givers.add(g); receivers.add(r);
  }
  if (pairs.length !== ids.length || givers.size !== ids.length || receivers.size !== ids.length) problems.push('not_one_to_one');
  return [...new Set(problems)];
}

// Quiet dropout repair as a pure function. `pairs` is the current loop ([giver, receiver] list) and `leaver` is leaving.
// 1. Santa of the leaver takes the leaver's receiver (A to X to B becomes A to B), if the organizer's rules allow it.
// 2. Otherwise move A or B to another spot in the loop (fewest changed matches wins).
// 3. Otherwise draw the remaining people again with the rules (everyone's match may change).
// 4. If even that is impossible, return null so the caller keeps the current draw and tells the organizer.
// Returns { pairs, tier } or null.
export function repairRing(pairs, leaver, forbidden = new Set(), rand = Math.random) {
  const link = pairs.find(([, r]) => r === leaver);
  const out = pairs.find(([g]) => g === leaver);
  if (!link || !out) return null;
  const a = link[0], b = out[1];
  const rest = pairs.filter(([g, r]) => g !== leaver && r !== leaver);
  const ids = pairs.map(([g]) => g).filter((g) => g !== leaver);
  if (ids.length < 2) return null;
  const ok = (g, r) => g !== r && !forbidden.has(pairKey(g, r));
  if (ok(a, b)) return { pairs: [...rest, [a, b]], tier: 1 };

  // Loop order starting at b and ending at a (a gives to b to close it).
  const next = new Map([...rest, [a, b]]);
  const order = [b];
  while (order[order.length - 1] !== a) order.push(next.get(order[order.length - 1]));
  const oldRecv = new Map(pairs);
  const toPairs = (o) => o.map((g, i) => [g, o[(i + 1) % o.length]]);
  const changes = (ps) => ps.filter(([g, r]) => oldRecv.get(g) !== r).length;
  const valid = (o) => o.every((g, i) => ok(g, o[(i + 1) % o.length]));
  let best = null;
  for (const m of [a, b]) {
    const base = order.filter((x) => x !== m);
    for (let i = 0; i < base.length; i++) {
      const cand = [...base.slice(0, i + 1), m, ...base.slice(i + 1)];
      if (!valid(cand)) continue;
      const ps = toPairs(cand);
      const c = changes(ps) + rand() * 0.5; // random tie-break
      if (!best || c < best.c) best = { c, ps };
    }
  }
  if (best) return { pairs: best.ps, tier: 2 };

  const fresh = ids.length >= 2 ? makeAssignments(ids, rand, forbidden) : null;
  return fresh ? { pairs: fresh, tier: 3 } : null;
}

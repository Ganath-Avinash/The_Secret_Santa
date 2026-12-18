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

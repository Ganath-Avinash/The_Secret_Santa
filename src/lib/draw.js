// One-to-one draw with nobody drawing themselves: shuffle, then link each person to the next in the
// shuffled ring (a single cycle, so every person gives once and receives once, and n >= 2 has no fixed point).
export function makeAssignments(ids, rand = Math.random) {
  if (ids.length < 2) throw new Error('need_two');
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.map((giver, i) => [giver, a[(i + 1) % a.length]]);
}

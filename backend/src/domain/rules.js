import { T, group } from '../store/keys.js';
import { pairKey } from '../../../src/lib/draw.js';

// The organizer's "must not draw each other" rules as "giver>receiver" keys, both directions.
export async function hardRules(store, groupId) {
  const rules = await store.query(T.SANTA, group(groupId), { skPrefix: 'RULE#' });
  return new Set(rules.flatMap((r) => [pairKey(r.a, r.b), pairKey(r.b, r.a)]));
}

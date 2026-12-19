import { T, group } from '../store/keys.js';

// One append-only record per important change. `detail` is for counts and ids of the actor/group only: NEVER who gives to whom.
const FORBIDDEN = ['receiver', 'giver', 'pairs', 'pairing', 'assign'];
export function auditPut(groupId, event, actorId, detail = {}) {
  for (const key of Object.keys(detail)) if (FORBIDDEN.some((f) => key.toLowerCase().includes(f))) throw new Error(`audit detail must not carry pairings (${key})`);
  const at = new Date().toISOString();
  return { put: { table: T.AUDIT, item: { PK: group(groupId), SK: `${at}#${Math.random().toString(36).slice(2, 8)}#${event}`, event, actorId, at, detail } } };
}

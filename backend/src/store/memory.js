// In-memory stand-in for DynamoDB used by the tests. It follows the same rules that matter to us:
// items are keyed by (PK, SK), query returns one partition ordered by SK, and `transact` is all-or-nothing with version checks.
export function memoryStore() {
  const tables = new Map();
  const tbl = (t) => { if (!tables.has(t)) tables.set(t, new Map()); return tables.get(t); };
  const id = (key) => `${key.PK}\u0000${key.SK}`;
  const clone = (x) => (x == null ? x : structuredClone(x));
  const log = []; // every operation, so tests can assert what a function touched

  const api = {
    log,
    async get(table, key) { log.push(['get', table, key.SK]); return clone(tbl(table).get(id(key))) ?? null; },
    async put(table, item) { log.push(['put', table, item.SK]); tbl(table).set(id(item), clone(item)); },
    async delete(table, key) { log.push(['delete', table, key.SK]); tbl(table).delete(id(key)); },
    async query(table, pk, { skPrefix = '' } = {}) {
      log.push(['query', table, skPrefix]);
      return [...tbl(table).values()].filter((i) => i.PK === pk && i.SK.startsWith(skPrefix)).sort((a, b) => (a.SK < b.SK ? -1 : 1)).map(clone);
    },
    async queryIndex(table, index, pk) { // GSI1 (member to group) and GSI2 (invite code to group)
      log.push(['queryIndex', table, index]);
      return [...tbl(table).values()].filter((i) => i[`${index}PK`] === pk).map(clone);
    },
    // ops: { put: {table, item, ifVersion?} } | { delete: {table, key} } | { check: {table, key, version} }  (check version of an existing item)
    async transact(ops) {
      log.push(['transact', ops.length]);
      for (const op of ops) {
        if (op.put?.ifVersion !== undefined) {
          const cur = tbl(op.put.table).get(id(op.put.item));
          if (!cur || (cur.version ?? 0) !== op.put.ifVersion) return false;
        }
        if (op.check) {
          const cur = tbl(op.check.table).get(id(op.check.key));
          if (!cur || (cur.version ?? 0) !== op.check.version) return false;
        }
      }
      for (const op of ops) {
        if (op.put) tbl(op.put.table).set(id(op.put.item), clone(op.put.item));
        if (op.delete) tbl(op.delete.table).delete(id(op.delete.key));
      }
      return true;
    },
    dump: (table) => [...tbl(table).values()].map(clone),
  };
  return api;
}

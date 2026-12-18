import postgres from 'postgres';

export const DB_MAX_CONNECTIONS = 3;
let sql;
// A few connections per warm serverless instance. The Supabase pooler stalls whenever more queries are queued than connections exist,
// so http.js lets at most DB_MAX_CONNECTIONS requests run at once.
// Supabase pooler (port 6543) needs prepare:false. Idle sockets are closed early (the pooler and frozen serverless instances can
// kill them silently, which otherwise leaves a query waiting forever).
export function db() {
  if (!sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    sql = postgres(url, { prepare: false, max: DB_MAX_CONNECTIONS, idle_timeout: 5, max_lifetime: 300, connect_timeout: 10 });
  }
  return sql;
}

// Drops the pool so the next request starts with fresh connections (used when a request timed out).
export function resetDb() {
  const old = sql;
  sql = undefined;
  if (old) old.end({ timeout: 1 }).catch(() => {});
}

import postgres from 'postgres';

let sql;
// One shared connection per warm serverless instance. Supabase pooler (port 6543) needs prepare:false.
export function db() {
  if (!sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    sql = postgres(url, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 10 });
  }
  return sql;
}

// Applies db/migrations/*.sql in filename order, once each. Usage: npm run migrate
import postgres from 'postgres';
import { readdir, readFile } from 'node:fs/promises';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is not set (see .env.example)'); process.exit(1); }
const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
const dir = new URL('../db/migrations/', import.meta.url);

await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
let ran = 0;
for (const f of files) {
  if (done.has(f)) continue;
  await sql.begin(async (tx) => {
    await tx.unsafe(await readFile(new URL(f, dir), 'utf8'));
    await tx`insert into schema_migrations (name) values (${f})`;
  });
  console.log('applied', f);
  ran++;
}
console.log(ran ? `done, ${ran} applied` : 'up to date');
await sql.end();

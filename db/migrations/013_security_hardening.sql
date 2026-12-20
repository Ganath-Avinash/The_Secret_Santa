-- Phase 17 audit: security and performance hardening. Additive and safe to run on the live database.

-- 1. Row Level Security on every table. The app talks to Postgres directly as the table owner (which bypasses RLS), so nothing changes
--    for it. But Supabase also publishes the `public` schema through its REST/GraphQL "Data API" to the `anon` and `authenticated` roles;
--    with RLS off, anyone holding the (public) anon key could read or write every table: addresses, sign-in code hashes, receipts, pairings.
--    RLS on with no policies means those roles see and change nothing.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Belt and braces: take the table privileges away from the API roles too (only on Supabase, where those roles exist), and make that the default for tables added later.
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;

-- 2. Sign-in code requests are now also limited per client address (20 an hour), which needs the address on the row.
alter table otp_codes add column if not exists ip text;
create index if not exists otp_codes_ip on otp_codes (ip, created_at desc);

-- 3. Lookups by organizer (group list, open-group cap, invite cap) had no index.
create index if not exists groups_organizer on groups (organizer_id);

-- Proof images live in Postgres (small, resized in the browser) and are only served through an authenticated endpoint.
create table if not exists purchases (
  group_id uuid not null references groups(id) on delete cascade,
  giver_id uuid not null references users(id) on delete cascade,
  item text not null check (char_length(item) between 2 and 100),
  price int not null check (price > 0),
  proof bytea not null,
  proof_type text not null check (proof_type in ('image/jpeg', 'image/png', 'image/webp')),
  late boolean not null default false,
  purchased_at timestamptz not null default now(),
  primary key (group_id, giver_id)
);

create table if not exists assignments (
  group_id uuid not null references groups(id) on delete cascade,
  giver_id uuid not null references users(id) on delete cascade,
  receiver_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, giver_id),
  unique (group_id, receiver_id),
  check (giver_id <> receiver_id)
);

alter table groups add column if not exists revealed_at timestamptz;

create table if not exists deliveries (
  group_id uuid not null references groups(id) on delete cascade,
  receiver_id uuid not null references users(id) on delete cascade,
  thanks text not null check (char_length(thanks) between 2 and 300),
  confirmed_at timestamptz not null default now(),
  primary key (group_id, receiver_id)
);

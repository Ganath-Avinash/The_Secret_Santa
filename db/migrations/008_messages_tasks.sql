-- One chat thread per assignment (identified by group + giver). Nothing here is ever sent to clients as an id.
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  giver_id uuid not null references users(id) on delete cascade,
  sender text not null check (sender in ('santa', 'receiver', 'system')),
  visible_to text not null default 'both' check (visible_to in ('both', 'santa', 'receiver')),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists messages_thread on messages (group_id, giver_id, created_at);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  giver_id uuid not null references users(id) on delete cascade,
  receiver_id uuid not null references users(id) on delete cascade,
  kind text not null,
  title text not null,
  token_hash text not null unique,
  status text not null default 'sent' check (status in ('sent', 'done', 'missed')),
  due_at timestamptz not null,
  answer text,
  clue text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists tasks_thread on tasks (group_id, giver_id);
create index if not exists tasks_due on tasks (status, due_at);

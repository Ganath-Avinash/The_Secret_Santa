create table if not exists wishlist_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  url text,
  price int not null check (price > 0),
  note text,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists wishlist_items_group_user on wishlist_items (group_id, user_id);

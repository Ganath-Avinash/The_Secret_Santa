-- Phase 3: groups, members, public budget pools.
create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('private', 'public')),
  budget int not null check (budget between 50 and 50000),   -- max price (INR) for wishlist items
  organizer_id uuid references users(id),                    -- null for public pools
  invite_code text not null unique,
  status text not null default 'open' check (status in ('open', 'drawn', 'running', 'revealed', 'cancelled')),
  min_size int not null default 3,
  max_size int not null default 30,
  fill_deadline timestamptz,                                 -- public pools: draw window closes
  drawn_at timestamptz,
  starts_at timestamptz,
  created_at timestamptz not null default now()
);
create index groups_public_open on groups (budget) where kind = 'public' and status = 'open';

create table members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid references users(id),
  email text not null,
  status text not null default 'invited' check (status in ('invited', 'joined', 'removed')),
  is_organizer boolean not null default false,
  is_participant boolean not null default true,
  invited_at timestamptz not null default now(),
  joined_at timestamptz
);
create unique index members_group_email on members (group_id, lower(email));
create index members_user on members (user_id);

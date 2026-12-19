-- Phase 13: event description and per-person gift preferences ("about me"). Additive only.
alter table groups add column if not exists description text check (description is null or char_length(description) <= 300);

create table if not exists gift_prefs (
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  about text not null check (char_length(about) between 1 and 500),
  primary key (group_id, user_id)
);

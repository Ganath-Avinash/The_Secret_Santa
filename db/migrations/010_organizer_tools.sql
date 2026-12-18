-- Organizer tools: avoid pairs (exclusions), wishlist visibility, late joiners, and "run it again" (link to the previous round).
alter table groups
  add column if not exists wishlist_visibility text not null default 'santa' check (wishlist_visibility in ('santa', 'everyone')),
  add column if not exists late_join boolean not null default false,
  add column if not exists previous_group_id uuid references groups(id) on delete set null;

-- Two members who must not draw each other (either way round). Only the organizer can read or change these.
create table if not exists exclusions (
  group_id uuid not null references groups(id) on delete cascade,
  member_a uuid not null references members(id) on delete cascade,
  member_b uuid not null references members(id) on delete cascade,
  primary key (group_id, member_a, member_b),
  check (member_a < member_b)
);

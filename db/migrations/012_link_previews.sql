-- Social-card previews for wishlist links, fetched on the server when a list is saved.
-- Keyed by (group, person, link) rather than by item, because a save replaces a person's items.
-- The app treats this table as optional: if it is missing, wishlists work and simply show no cards.
create table if not exists link_previews (
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  url text not null,
  title text,
  site text,
  image text,
  fetched_at timestamptz not null default now(),
  primary key (group_id, user_id, url)
);

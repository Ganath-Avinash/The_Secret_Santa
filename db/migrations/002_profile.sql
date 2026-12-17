-- Phase 2: structured delivery details. Additive only, so the live site keeps working while this ships.
-- (The old free-text users.address column is left in place and unused; drop it in a later cleanup.)
alter table users
  add column phone text,
  add column address_line text,
  add column city text,
  add column state text,
  add column pincode text;

-- Phase 0/1 core tables. Later phases add their own numbered files.
create extension if not exists pgcrypto;

create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  role text check (role in ('O','OP','P')),
  address text,
  created_at timestamptz not null default now()
);
create unique index users_email_lower on users (lower(email));

create table otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index otp_codes_email on otp_codes (lower(email), created_at desc);

-- ============================================
-- Territory Game — Supabase SQL Schema
-- Run this in: Supabase > SQL Editor > New Query
-- ============================================

-- Enable UUID extension (already enabled in Supabase by default)
-- create extension if not exists "pgcrypto";

-- ============================================
-- USERS TABLE
-- ============================================
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  color text not null,
  created_at timestamp with time zone default now()
);

-- Index for fast username lookup (login)
create index if not exists idx_users_username on users(username);

-- ============================================
-- ZONES TABLE
-- ============================================
create table if not exists zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  points_json jsonb not null,
  color text not null,
  created_at timestamp with time zone default now()
);

-- Index for loading zones by user
create index if not exists idx_zones_user_id on zones(user_id);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS
alter table users enable row level security;
alter table zones enable row level security;

-- USERS: anyone can read all users (for leaderboard)
create policy "Users are publicly readable"
  on users for select
  using (true);

-- USERS: anyone can insert (no auth — username-only login)
create policy "Anyone can create a user"
  on users for insert
  with check (true);

-- ZONES: anyone can read all zones (for map display)
create policy "Zones are publicly readable"
  on zones for select
  using (true);

-- ZONES: anyone can insert zones (user_id validated app-side)
create policy "Anyone can create a zone"
  on zones for insert
  with check (true);

-- ============================================
-- LEADERBOARD VIEW (optional — speeds up queries)
-- ============================================
create or replace view leaderboard as
  select
    u.id as user_id,
    u.username,
    u.color,
    count(z.id)::int as zone_count
  from users u
  left join zones z on z.user_id = u.id
  group by u.id, u.username, u.color
  order by zone_count desc;

-- ============================================
-- EXAMPLE TEST DATA (optional — delete if not needed)
-- ============================================
-- insert into users (username, color) values ('TestUser', '#38BDF8');

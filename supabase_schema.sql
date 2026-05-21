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
  gender text default 'male',
  pin text,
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
  room_id uuid references rooms(id) on delete cascade, -- Null for global map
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
-- GROUPS TABLE
-- ============================================
create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  description text,
  leader_id uuid references users(id) on delete set null,
  created_at timestamp with time zone default now()
);

-- Index for group name
create index if not exists idx_groups_name on groups(name);

-- GROUP MEMBERS table
create table if not exists group_members (
  user_id uuid references users(id) on delete cascade,
  group_id uuid references groups(id) on delete cascade,
  joined_at timestamp with time zone default now(),
  primary key (user_id, group_id)
);

-- Index for member lookup
create index if not exists idx_group_members_group_id on group_members(group_id);

-- ============================================
-- ROOMS TABLE (Multiplayer Sessions)
-- ============================================
create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_private boolean default false,
  created_by uuid references users(id),
  created_at timestamp with time zone default now()
);

-- ============================================
-- MESSAGES TABLE (Chat)
-- ============================================
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references users(id) on delete cascade,
  group_id uuid references groups(id) on delete cascade, -- Null if global/room chat
  room_id uuid references rooms(id) on delete cascade,   -- Null if global/group chat
  content text not null,
  created_at timestamp with time zone default now()
);

-- Index for chat history
create index if not exists idx_messages_created_at on messages(created_at);

-- ============================================
-- RLS POLICIES FOR NEW TABLES
-- ============================================

-- Groups: Publicly readable, restricted insert
alter table groups enable row level security;
create policy "Groups are publicly readable" on groups for select using (true);
create policy "Anyone can create a group" on groups for insert with check (true);

-- Group Members: Publicly readable, restricted join
alter table group_members enable row level security;
create policy "Group members are publicly readable" on group_members for select using (true);
create policy "Anyone can join a group" on group_members for insert with check (true);

-- Rooms: Publicly readable
alter table rooms enable row level security;
create policy "Rooms are publicly readable" on rooms for select using (true);
create policy "Anyone can create a room" on rooms for insert with check (true);

-- Messages: Publicly readable (simplified for anonymous use)
alter table messages enable row level security;
create policy "Messages are publicly readable" on messages for select using (true);
create policy "Anyone can send a message" on messages for insert with check (true);

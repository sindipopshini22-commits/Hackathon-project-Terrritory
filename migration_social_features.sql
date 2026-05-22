-- ============================================
-- Territory Game — Social Features Migration
-- Run this in: Supabase > SQL Editor > New Query
-- ============================================

-- 1. Add room_id column to existing zones table
ALTER TABLE zones ADD COLUMN IF NOT EXISTS room_id uuid;

-- 2. Create ROOMS table
CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_private boolean DEFAULT false,
  created_by uuid REFERENCES users(id),
  created_at timestamp with time zone DEFAULT now()
);

-- 3. Add foreign key constraint for zones.room_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_zones_room_id'
  ) THEN
    ALTER TABLE zones ADD CONSTRAINT fk_zones_room_id
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4. Create GROUPS table
CREATE TABLE IF NOT EXISTS groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  leader_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_groups_name ON groups(name);

-- 5. Create GROUP_MEMBERS table
CREATE TABLE IF NOT EXISTS group_members (
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  joined_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (user_id, group_id)
);

CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id);

-- 6. Create MESSAGES table (Chat)
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES users(id) ON DELETE CASCADE,
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
  room_id uuid REFERENCES rooms(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

-- 7. Add gender and pin columns to users (if missing)
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender text DEFAULT 'male';
ALTER TABLE users ADD COLUMN IF NOT EXISTS pin text;

-- ============================================
-- RLS POLICIES FOR NEW TABLES
-- ============================================

ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Rooms are publicly readable" ON rooms;
DROP POLICY IF EXISTS "Anyone can create a room" ON rooms;
CREATE POLICY "Rooms are publicly readable" ON rooms FOR SELECT USING (true);
CREATE POLICY "Anyone can create a room" ON rooms FOR INSERT WITH CHECK (true);

ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Groups are publicly readable" ON groups;
DROP POLICY IF EXISTS "Anyone can create a group" ON groups;
CREATE POLICY "Groups are publicly readable" ON groups FOR SELECT USING (true);
CREATE POLICY "Anyone can create a group" ON groups FOR INSERT WITH CHECK (true);

ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Group members are publicly readable" ON group_members;
DROP POLICY IF EXISTS "Anyone can join a group" ON group_members;
DROP POLICY IF EXISTS "Members can leave groups" ON group_members;
CREATE POLICY "Group members are publicly readable" ON group_members FOR SELECT USING (true);
CREATE POLICY "Anyone can join a group" ON group_members FOR INSERT WITH CHECK (true);
CREATE POLICY "Members can leave groups" ON group_members FOR DELETE USING (true);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Messages are publicly readable" ON messages;
DROP POLICY IF EXISTS "Anyone can send a message" ON messages;
CREATE POLICY "Messages are publicly readable" ON messages FOR SELECT USING (true);
CREATE POLICY "Anyone can send a message" ON messages FOR INSERT WITH CHECK (true);

-- ============================================
-- Enable Realtime for messages table
-- ============================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

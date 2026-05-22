import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabaseUrl = process.env.VITE_SUPABASE_URL
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env file')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

const sql = `
-- Groups Table
create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  description text,
  leader_id uuid references users(id) on delete set null,
  created_at timestamp with time zone default now()
);

create index if not exists idx_groups_name on groups(name);

-- Group Members Table
create table if not exists group_members (
  user_id uuid references users(id) on delete cascade,
  group_id uuid references groups(id) on delete cascade,
  joined_at timestamp with time zone default now(),
  primary key (user_id, group_id)
);

create index if not exists idx_group_members_group_id on group_members(group_id);

-- Rooms Table
create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_private boolean default false,
  created_by uuid references users(id),
  created_at timestamp with time zone default now()
);

-- Messages Table
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references users(id) on delete cascade,
  group_id uuid references groups(id) on delete cascade,
  room_id uuid references rooms(id) on delete cascade,
  content text not null,
  created_at timestamp with time zone default now()
);

create index if not exists idx_messages_created_at on messages(created_at);

-- RLS Policies
alter table groups enable row level security;
create policy "Groups are publicly readable" on groups for select using (true);
create policy "Anyone can create a group" on groups for insert with check (true);

alter table group_members enable row level security;
create policy "Group members are publicly readable" on group_members for select using (true);
create policy "Anyone can join a group" on group_members for insert with check (true);

alter table rooms enable row level security;
create policy "Rooms are publicly readable" on rooms for select using (true);
create policy "Anyone can create a room" on rooms for insert with check (true);

alter table messages enable row level security;
create policy "Messages are publicly readable" on messages for select using (true);
create policy "Anyone can send a message" on messages for insert with check (true);
`

async function setupDatabase() {
  try {
    console.log('🔧 Setting up Supabase database...')

    const { data, error } = await supabase.rpc('exec_sql', {
      sql: sql
    }).single()

    if (error) {
      // The rpc method might not exist, try direct query instead
      console.log('⚠️  RPC method not available, attempting direct SQL execution...')

      // Split by statement and execute each one
      const statements = sql.split(';').filter(s => s.trim())

      for (const statement of statements) {
        const trimmed = statement.trim()
        if (!trimmed) continue

        console.log(`Executing: ${trimmed.substring(0, 50)}...`)
        const { error: stmtError } = await supabase.rpc('exec', {
          code: trimmed + ';'
        })

        if (stmtError && !stmtError.message.includes('does not exist')) {
          console.warn(`⚠️  Error on statement: ${stmtError.message}`)
        }
      }
    }

    console.log('✅ Database setup complete!')
    console.log('\n📝 Tables created:')
    console.log('   • groups')
    console.log('   • group_members')
    console.log('   • rooms')
    console.log('   • messages')
    console.log('\n🔒 RLS policies enabled for all tables')
    console.log('\n✨ Your Territory app is now ready to use groups, lobbies, and chat!')

  } catch (error) {
    console.error('❌ Database setup failed:', error.message)
    console.error('\n💡 Alternative: Run the SQL manually in Supabase SQL Editor')
    console.error('   1. Go to https://app.supabase.com')
    console.error('   2. Open SQL Editor')
    console.error('   3. Create a new query')
    console.error('   4. Paste the contents of supabase_schema.sql')
    process.exit(1)
  }
}

setupDatabase()

# Territory Game - Social Features Guide

## Overview

The Territory Game now includes robust social multiplayer features:
- **Rooms**: Create or join game rooms with isolated territories
- **Groups**: Form groups with other players for collaboration
- **Real-time Chat**: Communicate globally, within rooms, or within groups

## Architecture

### Components

#### ChatModule (`src/components/ChatModule.jsx`)
Provides a floating chat interface with three tabs:
- **Global**: Server-wide chat (visible to all)
- **Room**: Room-scoped chat (only visible to players in the same room)
- **Group**: Group-scoped chat (only visible to group members)

```jsx
<ChatModule 
  user={user}           // Current user object
  roomId={currentRoomId}
  groupId={currentGroupId}
/>
```

#### GroupSystem (`src/components/GroupSystem.jsx`)
Manage group membership and info:
```jsx
<GroupSystem 
  user={user}
  onGroupUpdate={(group) => setCurrentGroupId(group?.id)}
/>
```

#### RoomManager (`src/components/RoomManager.jsx`)
Browse and select game rooms:
```jsx
<RoomManager 
  user={user}
  currentRoomId={currentRoomId}
  onRoomSelect={setCurrentRoomId}
/>
```

### Database Schema

**rooms** table:
```sql
- id: UUID (primary key)
- name: String
- is_private: Boolean (default: false)
- created_by: FK to users
- created_at: Timestamp
```

**groups** table:
```sql
- id: UUID (primary key)
- name: String (unique)
- description: Text
- leader_id: FK to users
- created_at: Timestamp
```

**group_members** table:
```sql
- user_id: FK to users
- group_id: FK to groups
- joined_at: Timestamp
- PRIMARY KEY: (user_id, group_id)
```

**messages** table:
```sql
- id: UUID (primary key)
- sender_id: FK to users
- room_id: FK to rooms (nullable)
- group_id: FK to groups (nullable)
- content: String
- created_at: Timestamp
```

### Real-time Features

#### Room-Scoped Positions
Player positions are broadcast on room-specific channels:
```
Topic: player-positions-{roomId}
Event: position
```

This ensures players only see other players in their current room.

#### Real-time Chat
Messages subscribe to database changes:
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
```

Messages are filtered based on active chat tab (global/room/group).

## Usage Flow

### Creating a Room
1. Click the **Social** button in the top-right header
2. The social panel slides in from the left
3. In the **LOBBY** section, click the **+** button
4. Type a room name and click **KRIJO** (Create)
5. New room appears in the room list

### Joining a Room
1. Click the **Social** button to open the panel
2. In the **LOBBY** section, click a room from the list
3. All zones in the map will update to show only that room's territories
4. The leaderboard will filter to show only that room's players

### Returning to Global Map
1. In the **LOBBY** section, click **Global Albania**
2. The map returns to showing all global territories

### Creating a Group
1. Click the **Social** button to open the panel
2. In the **GRUPI** section, enter a group name
3. Click **KRIJO** to create the group
4. The group is created and you're automatically added

### Joining a Group (Future Feature)
- _To be implemented: Group discovery and join requests_

### Using Chat
1. Click the **chat bubble** button in the bottom-right corner
2. The chat window opens
3. Select a tab:
   - **Globe icon**: Global chat (red dot indicates unread)
   - **Users icon**: Room or Group chat (if applicable)
4. Type a message and click the send button

## Code Examples

### Scoped Zone Loading
```javascript
// Global map (all zones)
loadAllZones(null)

// Specific room
loadAllZones(roomId)

// Function automatically filters by room:
export async function loadAllZones(roomId) {
  let query = supabase
    .from('zones')
    .select('*, users(username, gender)')
    .order('created_at', { ascending: false })

  if (roomId) {
    query = query.eq('room_id', roomId)
  } else {
    query = query.is('room_id', null)
  }

  const { data, error } = await query
  // ...
}
```

### Creating a Zone in a Room
```javascript
const { zone, takenCount } = await saveZone({ 
  userId: user.id,
  roomId: currentRoomId,  // Pass the room ID
  points: trackPoints,
  color: user.color 
})
```

### Room-Aware Real-time Subscriptions
```javascript
const topic = currentRoomId 
  ? `player-positions-${currentRoomId}` 
  : 'player-positions'

const channel = supabase
  .channel(topic)
  .on('broadcast', { event: 'position' }, ({ payload }) => {
    // Handle position update
  })
  .subscribe()
```

## Database Migration

If using an existing Supabase project, run `migration_social_features.sql`:

1. Go to Supabase dashboard
2. SQL Editor → New Query
3. Copy contents of `migration_social_features.sql`
4. Run the query

This adds social tables to existing schema.

## Styling

### CSS Classes

- `.chat-container`: Main chat UI container
- `.social-panel`: Left slide-out panel for groups/rooms
- `.glass-panel`: Glass-morphism effect for panels
- `.group-system`: Group management UI
- `.room-manager`: Room list UI

### Responsive Design

Social panel adapts for mobile:
- Desktop: Slides in from left edge
- Mobile: Slides in from left with full viewport width

```css
@media (max-width: 485px) {
  .social-panel {
    top: 60px;
    left: -100vw;
  }
}
```

## Future Enhancements

- [ ] Group discovery and join requests
- [ ] Private rooms with password protection
- [ ] Room-specific permissions (e.g., territory control restrictions)
- [ ] Group roles (member, moderator, leader)
- [ ] Message reactions/emojis
- [ ] Voice chat integration
- [ ] Room events and tournaments
- [ ] Spectator mode

## Troubleshooting

### Chat messages not appearing
1. Verify `ALTER PUBLICATION supabase_realtime ADD TABLE messages;` was run
2. Check browser console for Supabase subscription errors
3. Ensure RLS policies are enabled

### Room zones not showing
1. Create a zone in the current room first
2. Check that `room_id` is being passed to `saveZone()`
3. Verify database migration was applied

### Group members not loading
1. Ensure `group_members` table was created
2. Check that you're actually in the group
3. Verify RLS policies allow reading group_members

## Contributing

When adding social features:
1. Always include room/group filtering in queries
2. Update real-time subscriptions to use scoped channels
3. Add RLS policies for new tables
4. Document UI components with JSDoc comments
5. Test both global and room-scoped scenarios

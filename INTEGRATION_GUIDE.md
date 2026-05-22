# Territory Game Social Features - Integration Guide for Teams

## Quick Start

### Option 1: Apply Git Patches (Recommended)

If your web app is a git repository with similar structure:

```bash
# Navigate to your project root
cd your-web-app

# Apply the patches in order
git apply path/to/patches/0001-feat-Add-social-multiplayer-features-rooms-groups-an.patch
git apply path/to/patches/0002-docs-Add-comprehensive-social-features-guide-and-API.patch

# Or use git am (creates commits):
git am path/to/patches/*.patch
```

### Option 2: Manual Integration

If your app has a different structure, manually copy files:

1. **New Components** (copy into your `src/components/` directory):
   - `ChatModule.jsx` - Real-time chat interface
   - `GroupSystem.jsx` - Group management
   - `RoomManager.jsx` - Room browsing/creation

2. **Modified Files** (merge changes with your versions):
   - `src/pages/GamePage.jsx` - Primary game interface integration
   - `src/components/MapView.jsx` - Map-specific updates
   - `src/services/zoneService.js` - Room-scoped queries
   - `src/index.css` - Styling additions
   - `supabase_schema.sql` - Database schema updates

3. **Database Migration** (run in Supabase):
   - `migration_social_features.sql` (if database already exists)
   - OR `supabase_schema.sql` (for fresh setup)

---

## Integration Checklist

### Step 1: Copy Components
```bash
# Copy new components
cp src/components/ChatModule.jsx your-app/src/components/
cp src/components/GroupSystem.jsx your-app/src/components/
cp src/components/RoomManager.jsx your-app/src/components/
```

### Step 2: Update Service Layer
Review and integrate changes from:
- `src/services/zoneService.js` - Add room parameter to functions
- Update calls to `saveZone()`, `loadAllZones()`, `loadLeaderboard()`

### Step 3: Update Main Game Page
Integrate new state and UI from `src/pages/GamePage.jsx`:
```javascript
// Add state
const [currentRoomId, setCurrentRoomId] = useState(null)
const [currentGroupId, setCurrentGroupId] = useState(null)
const [showSocial, setShowSocial] = useState(false)

// Pass roomId to zone queries
loadAllZones(currentRoomId)
loadLeaderboard(currentRoomId)

// Add components to JSX
<GroupSystem user={user} onGroupUpdate={(g) => setCurrentGroupId(g?.id)} />
<RoomManager user={user} currentRoomId={currentRoomId} onRoomSelect={setCurrentRoomId} />
<ChatModule user={user} roomId={currentRoomId} groupId={currentGroupId} />
```

### Step 4: Add CSS Styling
Copy the social feature styles from `src/index.css` (lines 172-585):
- `.chat-container` and related
- `.glass-panel` and related
- `.social-panel`
- Animations: `scaleIn`, `slideDown`, etc.

### Step 5: Database Schema

#### For New Supabase Project:
Run `supabase_schema.sql` in full

#### For Existing Supabase Project:
Run `migration_social_features.sql` to add:
- `rooms` table
- `groups` table
- `group_members` table
- `messages` table
- Updated columns in `users` and `zones` tables

### Step 6: Test Integration
```bash
npm install
npm run dev
# Visit http://localhost:5173
# Try creating a room, group, and sending a message
```

---

## File Changes Summary

### New Files (3)
- `src/components/ChatModule.jsx` (166 lines)
- `src/components/GroupSystem.jsx` (134 lines)
- `src/components/RoomManager.jsx` (103 lines)

### Modified Files (6)
- `src/pages/GamePage.jsx` (+120 lines, -10 lines)
- `src/components/MapView.jsx` (+6 lines)
- `src/services/zoneService.js` (+29 lines, -6 lines)
- `src/index.css` (+414 lines)
- `supabase_schema.sql` (+76 lines, -2 lines)

### Database Migrations (2)
- `supabase_schema.sql` - Full schema with social features
- `migration_social_features.sql` - Retroactive updates to existing schema

---

## Key Integration Points

### Zone Scope by Room

**Before:**
```javascript
await saveZone({ userId, points, color })
const zones = await loadAllZones()
```

**After:**
```javascript
await saveZone({ userId, roomId, points, color })
const zones = await loadAllZones(roomId)  // null = global
```

### Real-time Subscriptions

**Before:**
```javascript
const channel = supabase.channel('player-positions')
```

**After:**
```javascript
const topic = roomId ? `player-positions-${roomId}` : 'player-positions'
const channel = supabase.channel(topic)
```

### Map View Methods

New method for handling room transitions:
```javascript
mapRef.current?.clearOtherPlayers()
```

---

## Dependencies

All components use existing dependencies:
- React (hooks)
- Supabase client
- lucide-react icons (for UI elements)

**No new npm packages required!**

---

## Optional Customizations

### Styling
- Modify CSS colors in `index.css` to match your brand
- Adjust `--blue`, `--surface*`, `--border` variables
- Change animation speeds (e.g., `0.3s` → `0.5s`)

### UI Text
- All Albanian text can be translated
- Search for "Shkruaj", "Emri", "KRIJO", etc. in components
- Localization ready (can extract to i18n)

### Database RLS Policies
- Current policies are permissive (public read/write for MVP)
- Tighten RLS if needed for production
- Example: Only creator can delete their room

---

## Troubleshooting

### Import Errors
If components fail to import:
```
// Check that ChatModule is exported as default:
export default function ChatModule({ user, roomId, groupId }) { ... }
```

### Chat Not Working
1. Verify Supabase realtime is enabled:
   ```sql
   ALTER PUBLICATION supabase_realtime ADD TABLE messages;
   ```
2. Check browser console for subscription errors
3. Verify RLS policies on `messages` table

### Room Zones Not Filtering
1. Ensure `room_id` is passed to all zone queries
2. Verify database migration ran successfully
3. Check that zones table has `room_id` column

### Styling Issues
1. Verify all CSS is included in `index.css`
2. Check that CSS variables are defined (`:root { --blue: ... }`)
3. Test in both light and dark mode

---

## Performance Notes

- Chat history limited to 50 messages per context
- Room list has max-height with scroll
- Realtime subscriptions auto-clean on component unmount
- Zones filtered at database level (not client-side)

---

## Support & Questions

When integrating:
- Compare your game structure with Territory's
- Save backup before applying patches
- Test in development first
- Check browser console for errors

Key files to review:
- `SOCIAL_FEATURES.md` - Detailed feature documentation
- `src/pages/GamePage.jsx` - See integration example
- Database migrations - Understand schema design

---

## Version Info

- Created: May 21, 2026
- Territory Game: v1.1.0 (Social Features Release)
- Supabase: v2.x (Realtime enabled)
- React: 18+

---

## Next Steps for Teams

1. **Review** - Read SOCIAL_FEATURES.md
2. **Backup** - Commit current state to git
3. **Apply** - Use patches or manual integration
4. **Test** - Verify all features work
5. **Customize** - Adjust styling/text as needed
6. **Deploy** - Push to staging then production

---

## Feedback Loop

After integration:
- Document any issues you encounter
- Suggest improvements
- Share with the team
- Update this guide as needed

Good luck with the integration! 🚀

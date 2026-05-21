import { supabase } from './supabaseClient.js'
import { pointInPolygon, getPolygonCenter, convexHull, calculatePolygonArea } from '../utils/geoUtils.js'

/**
 * Login or create user by username only.
 * Returns the user object.
 */
export async function checkUserExists(username) {
  const lower = username.trim().toLowerCase()
  const { data } = await supabase
    .from('users')
    .select('id')
    .eq('username', lower)
    .maybeSingle()
  return !!data
}

export async function registerUser(username, gender, pin) {
  const lower = username.trim().toLowerCase()
  if (!lower) throw new Error('Username nuk mund të jetë bosh.')
  const color = generateColor(lower)
  const { data, error } = await supabase
    .from('users')
    .insert({ username: lower, color, gender, pin })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function loginUser(username, pin) {
  const lower = username.trim().toLowerCase()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('username', lower)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Ky username nuk ekziston.')
  if (data.pin !== pin) throw new Error('PIN i gabuar.')
  return data
}

/**dmskadmakd */
/**
 * Save a zone and take over any overlapping enemy zones.
 * Returns { zone, takenCount }
 */
export async function saveZone({ userId, points, color }) {
  // Use convex hull — only the outer boundary, no internal crossing lines
  const hullPoints = convexHull(points)

  const { data, error } = await supabase
    .from('zones')
    .insert({ user_id: userId, points_json: hullPoints, color })
    .select()
    .single()

  if (error) throw error

  // Check for zone takeover — find other users' zones whose center falls inside new zone
  const { data: others } = await supabase
    .from('zones')
    .select('id, points_json')
    .neq('user_id', userId)

  let takenCount = 0
  if (others && others.length > 0) {
    const takenIds = others
      .filter((z) => z.points_json && pointInPolygon(getPolygonCenter(z.points_json), points))
      .map((z) => z.id)

    if (takenIds.length > 0) {
      await supabase.from('zones').update({ user_id: userId, color }).in('id', takenIds)
      takenCount = takenIds.length
    }
  }

  return { zone: data, takenCount }
}

/**
 * Load all zones (for map display).
 */
export async function loadAllZones() {
  const { data, error } = await supabase
    .from('zones')
    .select('*, users(username, gender)')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []).map((z) => ({
    ...z,
    username: z.users?.username || '',
    gender: z.users?.gender || 'male',
  }))
}

/**
 * Load leaderboard: users with zone counts.
 */
export async function loadLeaderboard() {
  const { data, error } = await supabase
    .from('zones')
    .select('user_id, color, points_json, users(username, color)')

  if (error) throw error

  const map = {}
  for (const row of data || []) {
    const uid = row.user_id
    if (!map[uid]) {
      map[uid] = {
        user_id: uid,
        username: row.users?.username || 'Unknown',
        color: row.users?.color || row.color,
        zone_count: 0,
        total_area: 0,
      }
    }
    map[uid].zone_count++
    map[uid].total_area += calculatePolygonArea(row.points_json || [])
  }

  return Object.values(map).sort((a, b) => b.total_area - a.total_area)
}

/**
 * Generate a deterministic hex color from a username string.
 */
function generateColor(username) {
  const palette = [
    '#38BDF8', '#22C55E', '#F97316', '#A855F7', '#EC4899',
    '#14B8A6', '#EAB308', '#06B6D4', '#F43F5E', '#84CC16',
    '#8B5CF6', '#10B981', '#FB923C', '#60A5FA', '#34D399',
  ]
  let hash = 0
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash)
  }
  return palette[Math.abs(hash) % palette.length]
}

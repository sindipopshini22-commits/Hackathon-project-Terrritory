import polygonClipping from 'polygon-clipping'
import { supabase } from './supabaseClient.js'
import { convexHull, calculatePolygonArea, toClipPoly, fromClipPolyAll } from '../utils/geoUtils.js'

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
 * Save a zone:
 * 1. Union new zone with all existing zones of this user → merged territory
 * 2. Clip overlapping zones of other users (subtract merged territory from theirs)
 * 3. Replace user's old zones with the merged result
 * Returns { zone, takenCount }
 */
export async function saveZone({ userId, points, color }) {
  const hullPoints = convexHull(points)
  const newPoly = toClipPoly(hullPoints)
  if (!newPoly) throw new Error('Zona është shumë e vogël.')

  // 1. Load all existing zones for this user
  const { data: myZones } = await supabase
    .from('zones').select('id, points_json').eq('user_id', userId)

  // 2. Union: merge new zone with all existing user zones into one territory
  const allMyPolys = [
    newPoly,
    ...(myZones || []).map((z) => toClipPoly(z.points_json)).filter(Boolean),
  ]
  let mergedTerritory
  try {
    mergedTerritory = polygonClipping.union(...allMyPolys)
  } catch {
    mergedTerritory = [newPoly[0]]
  }
  if (!mergedTerritory || !mergedTerritory.length) throw new Error('Gabim gjatë bashkimit të zonave.')

  // 3. Clip other users' zones that overlap with the merged territory
  const { data: others } = await supabase
    .from('zones').select('id, points_json, user_id, color').neq('user_id', userId)

  let takenCount = 0
  for (const zone of others || []) {
    const zonePoly = toClipPoly(zone.points_json)
    if (!zonePoly) continue

    let hasOverlap = false
    let remaining = null
    try {
      const intersection = polygonClipping.intersection(mergedTerritory, zonePoly)
      if (!intersection || !intersection.length) continue
      hasOverlap = true
      remaining = polygonClipping.difference(zonePoly, mergedTerritory)
    } catch {
      continue
    }

    if (!hasOverlap) continue

    // Delete their existing zone row
    await supabase.from('zones').delete().eq('id', zone.id)
    takenCount++

    // Re-insert what remains of their zone (may be multiple disconnected pieces)
    if (remaining && remaining.length) {
      const pieces = fromClipPolyAll(remaining)
      for (const pts of pieces) {
        if (pts.length < 3) continue
        await supabase.from('zones').insert({
          user_id: zone.user_id,
          points_json: pts,
          color: zone.color,
        })
      }
    }
  }

  // 4. Delete user's old zone rows, insert merged territory pieces
  const oldIds = (myZones || []).map((z) => z.id)
  if (oldIds.length) await supabase.from('zones').delete().in('id', oldIds)

  let firstZone = null
  for (const poly of mergedTerritory) {
    const pts = fromClipPolyAll([poly])[0]
    if (!pts || pts.length < 3) continue
    const { data, error } = await supabase
      .from('zones').insert({ user_id: userId, points_json: pts, color }).select().single()
    if (!error && !firstZone) firstZone = data
  }

  return { zone: firstZone, takenCount }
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

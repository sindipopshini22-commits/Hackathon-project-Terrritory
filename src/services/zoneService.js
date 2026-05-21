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

/**
 * Save a zone:
 * 1. Union new zone with all existing zones of this user → merged territory
 * 2. Clip overlapping zones of other users (subtract merged territory from theirs)
 * 3. Delete all old user zones, insert merged result
 * Returns { zone, takenCount }
 */
export async function saveZone({ userId, points, color }) {
  const hullPoints = convexHull(points)
  const newPoly = toClipPoly(hullPoints)
  if (!newPoly) throw new Error('Zona është shumë e vogël.')

  // 1. Load all existing zones for this user
  const { data: myZones, error: myZonesError } = await supabase
    .from('zones').select('id, points_json').eq('user_id', userId)
  if (myZonesError) throw myZonesError

  // 2. Build the list of user's existing valid polygons
  const existingPolys = (myZones || [])
    .map((z) => toClipPoly(z.points_json))
    .filter(Boolean)

  // 3. Union: new zone + all existing user zones → merged territory
  // Each element in mergedTerritory is one disconnected polygon piece
  let mergedTerritory
  if (existingPolys.length === 0) {
    // No existing zones — just use the new zone
    mergedTerritory = [newPoly[0]]
  } else {
    try {
      const unionResult = polygonClipping.union(newPoly, ...existingPolys)
      mergedTerritory = (unionResult && unionResult.length) ? unionResult : [newPoly[0], ...existingPolys.map(p => p[0])]
    } catch {
      // Union failed — keep all as separate pieces (will still replace old rows)
      mergedTerritory = [newPoly[0], ...existingPolys.map(p => p[0])]
    }
  }

  // 4. Clip overlapping zones of other users
  const { data: others } = await supabase
    .from('zones').select('id, points_json, user_id, color').neq('user_id', userId)

  let takenCount = 0
  for (const zone of others || []) {
    const zonePoly = toClipPoly(zone.points_json)
    if (!zonePoly) continue

    let intersection, remaining
    try {
      intersection = polygonClipping.intersection(mergedTerritory, zonePoly)
      if (!intersection || !intersection.length) continue
      remaining = polygonClipping.difference(zonePoly, mergedTerritory)
    } catch {
      continue
    }

    // Delete their zone
    const { error: delErr } = await supabase.from('zones').delete().eq('id', zone.id)
    if (delErr) continue // skip if can't delete (RLS)
    takenCount++

    // Re-insert whatever is left of their zone
    if (remaining && remaining.length) {
      for (const pts of fromClipPolyAll(remaining)) {
        if (pts.length < 3) continue
        await supabase.from('zones').insert({ user_id: zone.user_id, points_json: pts, color: zone.color })
      }
    }
  }

  // 5. Delete ALL old user zones by user_id (catches any missed by ID list)
  const { error: deleteError } = await supabase
    .from('zones').delete().eq('user_id', userId)
  if (deleteError) throw new Error('Nuk u fshihen zonat e vjetra. Shto DELETE policy në Supabase: CREATE POLICY "delete_zones" ON zones FOR DELETE USING (true);')

  // 6. Insert merged territory (one row per disconnected piece)
  let firstZone = null
  for (const poly of mergedTerritory) {
    const piecePts = fromClipPolyAll([poly])[0]
    if (!piecePts || piecePts.length < 3) continue
    const { data, error } = await supabase
      .from('zones').insert({ user_id: userId, points_json: piecePts, color }).select().single()
    if (!error && !firstZone) firstZone = data
  }

  return { zone: firstZone, takenCount }
}

/**
 * One-time migration: merge all existing zones per user using the new union logic.
 * Call this once from the UI, then remove the trigger button.
 */
export async function migrateAllZones() {
  const { data: allZones, error } = await supabase
    .from('zones').select('id, user_id, points_json, color')
  if (error) throw error
  if (!allZones || !allZones.length) return { migrated: 0 }

  // Group zones by user
  const byUser = {}
  for (const z of allZones) {
    if (!byUser[z.user_id]) byUser[z.user_id] = []
    byUser[z.user_id].push(z)
  }

  let migrated = 0
  for (const [uid, zones] of Object.entries(byUser)) {
    if (zones.length < 2) continue // only 1 zone, nothing to merge

    const color = zones[0].color
    const polys = zones.map((z) => toClipPoly(z.points_json)).filter(Boolean)
    if (polys.length < 2) continue

    let merged
    try {
      merged = polygonClipping.union(...polys)
    } catch {
      continue
    }
    if (!merged || !merged.length) continue

    // Delete all old zones for this user
    const { error: delErr } = await supabase
      .from('zones').delete().eq('user_id', uid)
    if (delErr) continue

    // Insert merged result
    for (const poly of merged) {
      const pts = fromClipPolyAll([poly])[0]
      if (!pts || pts.length < 3) continue
      await supabase.from('zones').insert({ user_id: uid, points_json: pts, color })
    }
    migrated++
  }

  return { migrated }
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

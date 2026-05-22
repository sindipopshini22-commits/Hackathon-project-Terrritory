import * as turf from '@turf/turf'
import { supabase } from './supabaseClient.js'
import { convexHull, calculatePolygonArea } from '../utils/geoUtils.js'

// Convert {lat,lng}[] → turf Polygon feature (closed ring, [lng,lat] order)
function toTurfPoly(points) {
  if (!points || points.length < 3) return null
  const coords = points.map((p) => [p.lng, p.lat])
  if (coords[0][0] !== coords[coords.length - 1][0] || coords[0][1] !== coords[coords.length - 1][1]) {
    coords.push([coords[0][0], coords[0][1]])
  }
  try { return turf.polygon([coords]) } catch { return null }
}

// Extract {lat,lng}[] from a turf Feature<Polygon|MultiPolygon>
// Returns array of point-arrays (one per polygon piece)
function fromTurfFeature(feature) {
  if (!feature?.geometry) return []
  const { type, coordinates } = feature.geometry
  if (type === 'Polygon') {
    const pts = coordinates[0].slice(0, -1).map(([lng, lat]) => ({ lat, lng }))
    return pts.length >= 3 ? [pts] : []
  }
  if (type === 'MultiPolygon') {
    return coordinates
      .map((poly) => poly[0].slice(0, -1).map(([lng, lat]) => ({ lat, lng })))
      .filter((pts) => pts.length >= 3)
  }
  return []
}

/**
 * Login or create user by username only.
 * Returns the user object.
 */
function shouldUseLocalAuth(error) {
  const message = (error?.message || '').toLowerCase()
  const code = String(error?.code || '')
  return (
    error instanceof TypeError ||
    !error?.code ||
    code === 'PGRST205' ||
    code === '42501' ||  // permission denied
    code === '42000' ||  // insufficient privilege
    code === '23503' ||  // foreign key violation (user not in DB)
    message.includes('permission denied') ||
    message.includes('row-level security') ||
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('load failed') ||
    message.includes('schema cache') ||
    message.includes('connection refused') ||
    message.includes('timeout')
  )
}

function getLocalUsers() {
  try {
    return JSON.parse(localStorage.getItem('territory_local_users') || '[]')
  } catch {
    return []
  }
}

function saveLocalUsers(users) {
  localStorage.setItem('territory_local_users', JSON.stringify(users))
}

function createLocalId() {
  return crypto?.randomUUID?.() || `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function getRoomKey(roomId) {
  return roomId || 'global'
}

function getLocalZones(roomId) {
  try {
    return JSON.parse(localStorage.getItem(`territory_zones_${getRoomKey(roomId)}`) || '[]')
  } catch {
    return []
  }
}

function saveLocalZones(roomId, zones) {
  localStorage.setItem(`territory_zones_${getRoomKey(roomId)}`, JSON.stringify(zones))
}

function attachLocalUserInfo(zones) {
  const users = getLocalUsers()
  return zones.map((zone) => {
    const localUser = users.find((user) => user.id === zone.user_id)
    return {
      ...zone,
      username: zone.username || localUser?.username || '',
      gender: zone.gender || localUser?.gender || 'male',
      users: zone.users || (localUser ? { username: localUser.username, color: localUser.color, gender: localUser.gender } : undefined),
    }
  })
}

export async function checkUserExists(username) {
  const lower = username.trim().toLowerCase()
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .eq('username', lower)
      .maybeSingle()
    if (error) throw error
    return !!data
  } catch (error) {
    if (!shouldUseLocalAuth(error)) throw error
    return getLocalUsers().some((user) => user.username === lower)
  }
}

export async function registerUser(username, gender, pin) {
  const lower = username.trim().toLowerCase()
  if (!lower) throw new Error('Username nuk mund të jetë bosh.')
  const color = generateColor(lower)
  try {
    const { data, error } = await supabase
      .from('users')
      .insert({ username: lower, color, gender, pin })
      .select()
      .single()
    if (error) throw error
    return data
  } catch (error) {
    if (!shouldUseLocalAuth(error)) throw error
    const users = getLocalUsers()
    if (users.some((user) => user.username === lower)) {
      throw new Error('Ky username ekziston tashmë.')
    }
    const localUser = {
      id: createLocalId(),
      username: lower,
      color,
      gender,
      pin,
      created_at: new Date().toISOString(),
      isLocal: true,
    }
    saveLocalUsers([...users, localUser])
    return localUser
  }
}

export async function loginUser(username, pin) {
  const lower = username.trim().toLowerCase()
  const color = generateColor(lower)

  // Separate the network call from PIN validation so our own thrown errors
  // never fall into the local-storage fallback (they have no .code and would
  // match the !error?.code branch in shouldUseLocalAuth).
  let supabaseData = undefined
  let supabaseErr = null
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('username', lower)
      .maybeSingle()
    if (error) supabaseErr = error
    else supabaseData = data
  } catch (err) {
    supabaseErr = err
  }

  if (!supabaseErr) {
    // Supabase responded — validate here, never fall back to local storage
    if (!supabaseData) throw new Error('Ky username nuk ekziston.')
    if (supabaseData.pin !== pin) throw new Error('PIN i gabuar.')
    return supabaseData
  }

  // Supabase failed (network / RLS / schema) — use local fallback
  if (!shouldUseLocalAuth(supabaseErr)) throw supabaseErr
  const users = getLocalUsers()
  const localUser = users.find((u) => u.username === lower)
  if (!localUser) {
    const newLocalUser = {
      id: createLocalId(),
      username: lower,
      color,
      gender: 'male',
      pin,
      created_at: new Date().toISOString(),
      isLocal: true,
    }
    saveLocalUsers([...users, newLocalUser])
    return newLocalUser
  }
  if (localUser.pin !== pin) throw new Error('PIN i gabuar.')
  return localUser
}

/**
 * Save a zone (turf.js-based):
 * - Same user zones that overlap → union (merge into one)
 * - Other users' zones that overlap → difference (clip their zone)
 * - No overlap anywhere → new separate zone
 *
 * Zone is ALWAYS created at the end, even if merging/clipping partially fails.
 */
export async function saveZone({ userId, roomId, points, color }) {
  const hullPoints = convexHull(points)
  let newZonePoly = toTurfPoly(hullPoints)
  if (!newZonePoly) throw new Error('Zona është shumë e vogël.')

  // Load all existing zones in the current room/global scope.
  let existingQuery = supabase.from('zones').select('*')
  if (roomId) {
    existingQuery = existingQuery.eq('room_id', roomId)
  } else {
    existingQuery = existingQuery.is('room_id', null)
  }

  const { data: existingZones, error: fetchError } = await existingQuery
  if (fetchError) {
    if (!shouldUseLocalAuth(fetchError)) throw fetchError
    const localUser = getLocalUsers().find((user) => user.id === userId)
    const zone = {
      id: createLocalId(),
      user_id: userId,
      room_id: roomId || null,
      points_json: hullPoints,
      color,
      created_at: new Date().toISOString(),
      username: localUser?.username || '',
      gender: localUser?.gender || 'male',
    }
    saveLocalZones(roomId, [zone, ...getLocalZones(roomId)])
    return { zone, takenCount: 0 }
  }

  const ownZonesToDelete = []
  let takenCount = 0

  for (const oldZone of existingZones || []) {
    const oldPoly = toTurfPoly(oldZone.points_json)
    if (!oldPoly) continue

    let intersects = false
    try { intersects = turf.booleanIntersects(newZonePoly, oldPoly) } catch { continue }
    if (!intersects) continue

    if (oldZone.user_id === userId) {
      // ── SAME USER: union — merge old zone into the new one ──
      try {
        const merged = turf.union(turf.featureCollection([newZonePoly, oldPoly]))
        // Only accept Polygon result (truly overlapping). MultiPolygon means they just touch.
        if (merged?.geometry?.type === 'Polygon') {
          newZonePoly = merged
          ownZonesToDelete.push(oldZone.id)
        }
      } catch { /* skip this pair silently */ }

    } else {
      // ── OTHER USER: clip their zone ──
      let clipped = null
      try { clipped = turf.difference(turf.featureCollection([oldPoly, newZonePoly])) } catch { continue }

      const { error: delErr } = await supabase.from('zones').delete().eq('id', oldZone.id)
      if (delErr) continue // RLS blocked — skip without crashing
      takenCount++

      if (clipped) {
        for (const pts of fromTurfFeature(clipped)) {
          await supabase.from('zones').insert({ user_id: oldZone.user_id, room_id: roomId, points_json: pts, color: oldZone.color })
        }
      }
    }
  }

  // Delete own merged zones — if DELETE is blocked by RLS, skip merging but still create new zone
  if (ownZonesToDelete.length > 0) {
    const { error: delErr } = await supabase.from('zones').delete().in('id', ownZonesToDelete)
    if (delErr) {
      // RLS missing: can't delete old zones, so don't merge — just create new zone separately
      // Fix: run in Supabase SQL Editor: CREATE POLICY "delete_zones" ON zones FOR DELETE USING (true);
      newZonePoly = toTurfPoly(hullPoints) // reset to just the new zone (no merge)
    }
  }

  // Always insert the new (possibly merged) zone
  const piecesToInsert = fromTurfFeature(newZonePoly)
  if (!piecesToInsert.length) throw new Error('Zona ka të dhëna të pavlefshme.')

  let firstZone = null
  let insertError = null

  for (const pts of piecesToInsert) {
    const { data, error } = await supabase
      .from('zones')
      .insert({ user_id: userId, room_id: roomId, points_json: pts, color })
      .select()
      .single()

    if (error) {
      insertError = error
      // Permission / RLS / FK error → fall back to local storage gracefully
      if (shouldUseLocalAuth(error)) {
        const localUser = getLocalUsers().find((u) => u.id === userId)
        const zone = {
          id: createLocalId(),
          user_id: userId,
          room_id: roomId || null,
          points_json: hullPoints,
          color,
          created_at: new Date().toISOString(),
          username: localUser?.username || '',
          gender: localUser?.gender || 'male',
        }
        saveLocalZones(roomId, [zone, ...getLocalZones(roomId)])
        return { zone, takenCount: 0 }
      }
      break // non-recoverable error — stop inserting and throw below
    }

    if (!firstZone) firstZone = data
  }

  if (!firstZone) {
    // Surface the real Supabase error message to the user
    const detail = insertError?.message || insertError?.code || 'Kontrollo Supabase policies dhe lidhjen.'
    throw new Error(detail)
  }

  return { zone: firstZone, takenCount }
}

/**
 * One-time migration: merge all existing zones per user.
 */
export async function migrateAllZones() {
  const { data: allZones, error } = await supabase
    .from('zones').select('id, user_id, points_json, color')
  if (error) {
    if (shouldUseLocalAuth(error)) return { migrated: 0 }
    throw error
  }
  if (!allZones?.length) return { migrated: 0 }

  // Group by user
  const byUser = {}
  for (const z of allZones) {
    if (!byUser[z.user_id]) byUser[z.user_id] = []
    byUser[z.user_id].push(z)
  }

  let migrated = 0
  for (const [uid, zones] of Object.entries(byUser)) {
    if (zones.length < 2) continue

    const color = zones[0].color
    let merged = toTurfPoly(zones[0].points_json)
    if (!merged) continue

    for (let i = 1; i < zones.length; i++) {
      const poly = toTurfPoly(zones[i].points_json)
      if (!poly) continue
      try {
        const result = turf.union(turf.featureCollection([merged, poly]))
        if (result) merged = result
      } catch { }
    }

    const { error: delErr } = await supabase.from('zones').delete().eq('user_id', uid)
    if (delErr) continue

    for (const pts of fromTurfFeature(merged)) {
      await supabase.from('zones').insert({ user_id: uid, points_json: pts, color })
    }
    migrated++
  }

  return { migrated }
}

/**
 * Load all zones (for map display).
 */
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

  if (error) {
    if (!shouldUseLocalAuth(error)) throw error
    return attachLocalUserInfo(getLocalZones(roomId))
  }
  return (data || []).map((z) => ({
    ...z,
    username: z.users?.username || '',
    gender: z.users?.gender || 'male',
  }))
}

/**
 * Load leaderboard: users with zone counts.
 */
export async function loadLeaderboard(roomId) {
  let query = supabase
    .from('zones')
    .select('user_id, color, points_json, users(username, color)')

  if (roomId) {
    query = query.eq('room_id', roomId)
  } else {
    query = query.is('room_id', null)
  }

  const { data, error } = await query

  if (error) {
    if (!shouldUseLocalAuth(error)) throw error
    const map = {}
    for (const row of attachLocalUserInfo(getLocalZones(roomId))) {
      const uid = row.user_id
      if (!map[uid]) {
        map[uid] = {
          user_id: uid,
          username: row.username || 'Unknown',
          color: row.color,
          zone_count: 0,
          total_area: 0,
        }
      }
      map[uid].zone_count++
      map[uid].total_area += calculatePolygonArea(row.points_json || [])
    }
    return Object.values(map).sort((a, b) => b.total_area - a.total_area)
  }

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

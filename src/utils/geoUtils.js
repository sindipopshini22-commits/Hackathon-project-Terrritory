const EARTH_RADIUS_M = 6371000

/**
 * Haversine distance between two lat/lng points in meters.
 */
export function calculateDistance(p1, p2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(p2.lat - p1.lat)
  const dLng = toRad(p2.lng - p1.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_M * c
}

/**
 * Sum of distances along a path of points.
 */
export function calculateTotalDistance(points) {
  if (points.length < 2) return 0
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += calculateDistance(points[i - 1], points[i])
  }
  return total
}

/**
 * Speed in km/h between two points (with timestamps).
 * Returns null if time delta is 0.
 */
export function calculateSpeedKmH(p1, p2) {
  const distM = calculateDistance(p1, p2)
  const dtSec = (p2.timestamp - p1.timestamp) / 1000
  if (dtSec <= 0) return null
  return (distM / dtSec) * 3.6
}

/**
 * Classify movement type.
 */
export function getMovementType(speedKmH) {
  if (speedKmH === null || speedKmH === undefined) return 'unknown'
  if (speedKmH <= 8) return 'walking'
  if (speedKmH <= 20) return 'running'
  if (speedKmH <= 25) return 'fast'
  return 'invalid'
}

export const MOVEMENT_LABELS = {
  walking: 'Walking',
  running: 'Running',
  fast: 'Fast Movement',
  invalid: 'Invalid Speed',
  unknown: '—',
}

export const MOVEMENT_COLORS = {
  walking: '#22C55E',
  running: '#38BDF8',
  fast: '#F97316',
  invalid: '#EF4444',
  unknown: '#94A3B8',
}

/**
 * Should we add this new point to the track?
 * - accuracy must be <= 50m
 * - distance from last point must be >= 5m
 * - speed must be <= 25 km/h
 */
export function shouldAddPoint(newPoint, lastPoint, speedKmH) {
  if (newPoint.accuracy > 100) return { add: false, reason: 'low_accuracy' }
  if (lastPoint) {
    const dist = calculateDistance(lastPoint, newPoint)
    if (dist < 3) return { add: false, reason: 'too_close' }
  }
  if (speedKmH !== null && speedKmH > 50) return { add: false, reason: 'too_fast' }
  return { add: true, reason: null }
}

/**
 * Is the loop closed? Current point is within `thresholdM` of the start point.
 */
export function isLoopClosed(currentPoint, startPoint, thresholdM = 40) {
  if (!startPoint) return false
  return calculateDistance(currentPoint, startPoint) <= thresholdM
}

/**
 * Can we create a zone?
 * - >= 10 GPS points
 * - >= 60s elapsed
 * - >= 100m total distance
 * - loop closed: current GPS position within 25m of start
 * - speed <= 25 km/h
 *
 * currentPoint: the raw GPS reading (most recent position, may not be in track yet).
 * If omitted, falls back to the last track point.
 */
export function canCreateZone({
  points,
  elapsedMs,
  totalDistanceM,
  speedKmH,
  currentPoint,
}) {
  const reasons = []

  const startPoint = points[0]
  const checkPoint = currentPoint || points[points.length - 1]
  const distToStart = startPoint && checkPoint ? calculateDistance(startPoint, checkPoint) : Infinity

  if (points.length < 10) reasons.push(`Nevojiten min 10 pika GPS (tani: ${points.length})`)
  if (elapsedMs < 60000) reasons.push(`Nevojiten min 60s (tani: ${Math.floor(elapsedMs / 1000)}s)`)
  if (totalDistanceM < 100) reasons.push(`Nevojiten min 100m (tani: ${totalDistanceM.toFixed(0)}m)`)
  if (distToStart > 25) reasons.push(`Kthehu pranë fillimit (<25m, tani: ${distToStart.toFixed(0)}m)`)
  if (speedKmH !== null && speedKmH > 25) reasons.push('Shpejtësia shumë e lartë (>25 km/h)')

  return {
    canCreate: reasons.length === 0,
    reasons,
  }
}

/**
 * Convex hull (Andrew's monotone chain).
 * Returns the outer boundary points of a set of lat/lng points.
 */
export function convexHull(points) {
  if (points.length < 3) return points
  // Sort by longitude (x) first, then latitude (y) — required for Andrew's monotone chain
  const sorted = [...points].sort((a, b) => a.lng - b.lng || a.lat - b.lat)
  const cross = (O, A, B) =>
    (A.lng - O.lng) * (B.lat - O.lat) - (A.lat - O.lat) * (B.lng - O.lng)
  const lower = []
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop()
    lower.push(p)
  }
  const upper = []
  for (const p of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop()
    upper.push(p)
  }
  lower.pop()
  upper.pop()
  return [...lower, ...upper]
}

/**
 * Ray-casting point-in-polygon test.
 */
export function pointInPolygon(point, polygon) {
  let inside = false
  const x = point.lat, y = point.lng
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lat, yi = polygon[i].lng
    const xj = polygon[j].lat, yj = polygon[j].lng
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

/**
 * Centroid of a polygon.
 */
export function getPolygonCenter(points) {
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length
  const lng = points.reduce((s, p) => s + p.lng, 0) / points.length
  return { lat, lng }
}

/**
 * Polygon area in m² using Shoelace + spherical approximation.
 */
export function calculatePolygonArea(points) {
  if (!points || points.length < 3) return 0
  const R = 6371000
  let area = 0
  const n = points.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const lat1 = points[i].lat * Math.PI / 180
    const lat2 = points[j].lat * Math.PI / 180
    const dLng = (points[j].lng - points[i].lng) * Math.PI / 180
    area += dLng * (2 + Math.sin(lat1) + Math.sin(lat2))
  }
  return Math.abs(area * R * R / 2)
}

export function formatArea(m2) {
  if (m2 < 10000) return `${Math.round(m2)} m²`
  if (m2 < 1000000) return `${(m2 / 1000).toFixed(1)}k m²`
  return `${(m2 / 1000000).toFixed(3)} km²`
}

/**
 * Format meters to display string.
 */
export function formatDistance(meters) {
  if (meters < 1000) return `${meters.toFixed(0)}m`
  return `${(meters / 1000).toFixed(2)}km`
}

/**
 * Format milliseconds to MM:SS.
 */
export function formatElapsed(ms) {
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/**
 * Convert {lat, lng}[] to polygon-clipping MultiPolygon format: [ [ [[lng,lat],...] ] ]
 */
export function toClipPoly(points) {
  if (!points || points.length < 3) return null
  const ring = points.map((p) => [p.lng, p.lat])
  // Ensure ring is closed
  if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
    ring.push([ring[0][0], ring[0][1]])
  }
  return [[ring]] // MultiPolygon: [ Polygon: [ outerRing ] ]
}

/**
 * Convert polygon-clipping MultiPolygon result back to an array of {lat, lng}[] point arrays.
 * Each element of the returned array is one disconnected polygon piece.
 */
export function fromClipPolyAll(multiPoly) {
  if (!multiPoly || !multiPoly.length) return []
  return multiPoly
    .map((polygon) => {
      const ring = polygon[0] // outer ring only; ignore holes
      const isClosed =
        ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
      const pts = isClosed ? ring.slice(0, -1) : ring
      return pts.map(([lng, lat]) => ({ lat, lng }))
    })
    .filter((pts) => pts.length >= 3)
}

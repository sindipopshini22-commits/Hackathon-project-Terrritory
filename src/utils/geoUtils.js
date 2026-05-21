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
  if (newPoint.accuracy > 50) return { add: false, reason: 'low_accuracy' }
  if (lastPoint) {
    const dist = calculateDistance(lastPoint, newPoint)
    if (dist < 5) return { add: false, reason: 'too_close' }
  }
  if (speedKmH !== null && speedKmH > 25) return { add: false, reason: 'too_fast' }
  return { add: true, reason: null }
}

/**
 * Is the loop closed? Current point is within `thresholdM` of the start point.
 */
export function isLoopClosed(currentPoint, startPoint, thresholdM = 25) {
  if (!startPoint) return false
  return calculateDistance(currentPoint, startPoint) <= thresholdM
}

/**
 * Can we create a zone?
 * Requirements:
 * - tracking active (handled by caller)
 * - >= 10 GPS points
 * - >= 60s elapsed
 * - >= 100m total distance
 * - loop is closed (<25m from start)
 * - speed is valid (<= 25 km/h)
 */
export function canCreateZone({
  points,
  elapsedMs,
  totalDistanceM,
  currentPoint,
  speedKmH,
}) {
  const reasons = []

  if (points.length < 10) reasons.push(`Nevojiten min 10 pika GPS (tani: ${points.length})`)
  if (elapsedMs < 60000) reasons.push(`Nevojiten min 60 sekonda (tani: ${Math.floor(elapsedMs / 1000)}s)`)
  if (totalDistanceM < 100) reasons.push(`Nevojiten min 100m (tani: ${totalDistanceM.toFixed(0)}m)`)
  if (!isLoopClosed(currentPoint, points[0])) reasons.push('Kthehu afër pikës fillestare (<25m)')
  if (speedKmH !== null && speedKmH > 25) reasons.push('Shpejtësia shumë e lartë')

  return {
    canCreate: reasons.length === 0,
    reasons,
  }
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

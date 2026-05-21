/**
 * GPS Service — wraps navigator.geolocation.watchPosition
 * Returns a cleanup function to stop watching.
 */

export function startGPSTracking({ onPoint, onError, onStatus }) {
  if (!navigator.geolocation) {
    onError('GPS nuk mbështetet nga ky browser.')
    return () => {}
  }

  onStatus('acquiring')

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onStatus('active')
      onPoint({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        timestamp: pos.timestamp,
      })
    },
    (err) => {
      if (err.code === err.PERMISSION_DENIED) {
        onError('GPS aksesi u refuzua. Lejo GPS-in në settings.')
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        onError('GPS pozicioni i padisponueshëm.')
      } else if (err.code === err.TIMEOUT) {
        onError('GPS timeout. Kontrollo lidhjen.')
      } else {
        onError('Gabim GPS i panjohur.')
      }
      onStatus('error')
    },
    {
      enableHighAccuracy: true,
      maximumAge: 1000,
      timeout: 10000,
    }
  )

  return () => {
    navigator.geolocation.clearWatch(watchId)
  }
}

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('GPS nuk mbështetet.'))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    })
  })
}

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Albania center
const ALBANIA_CENTER = [41.1533, 20.1683]
const DEFAULT_ZOOM = 7

function personMarkerHtml(color, gender = 'male', username = '') {
  const emoji = gender === 'female' ? '🚶‍♀️' : '🚶‍♂️'
  const label = username ? `
    <div style="
      background:rgba(10,15,30,0.88);
      border:1px solid ${color}99;
      border-radius:6px;
      padding:2px 8px;
      color:${color};
      font-family:'Barlow Condensed',sans-serif;
      font-size:12px;
      font-weight:700;
      letter-spacing:0.07em;
      white-space:nowrap;
      pointer-events:none;
      box-shadow:0 2px 8px rgba(0,0,0,0.6);
      backdrop-filter:blur(6px);
      -webkit-backdrop-filter:blur(6px);
    ">${username}</div>` : ''
  return `
    <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
      ${label}
      <div style="
        font-size:32px;line-height:1;
        filter:drop-shadow(0 3px 6px rgba(0,0,0,0.7));
      ">${emoji}</div>
      <div style="
        width:10px;height:10px;border-radius:50%;
        background:${color};
        box-shadow:0 0 10px ${color}, 0 0 4px ${color};
        border:2px solid rgba(255,255,255,0.8);
        animation:blink 2s ease-in-out infinite;
      "></div>
    </div>
  `
}

function createGPSMarkerIcon(color = '#38BDF8', gender = 'male', username = '') {
  const hasLabel = !!username
  return L.divIcon({
    className: '',
    html: personMarkerHtml(color, gender, username),
    iconSize: [hasLabel ? 110 : 36, hasLabel ? 70 : 50],
    iconAnchor: [hasLabel ? 55 : 18, hasLabel ? 70 : 50],
  })
}

const MapView = forwardRef(function MapView({ zones = [], trackPoints = [], userColor = '#38BDF8' }, ref) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef({ gps: null })
  const polylineRef = useRef(null)
  const zoneLayersRef = useRef([])
  const labelLayersRef = useRef([])
  const otherPlayersRef = useRef({})

  // Expose imperative methods
  useImperativeHandle(ref, () => ({
    updateGPSMarker(lat, lng, gender = 'male', username = '') {
      if (!mapRef.current) return
      const pos = [lat, lng]
      if (!markersRef.current.gps) {
        markersRef.current.gps = L.marker(pos, {
          icon: createGPSMarkerIcon(userColor, gender, username),
          zIndexOffset: 1000,
        }).addTo(mapRef.current)
      } else {
        markersRef.current.gps.setLatLng(pos)
      }
    },
    updateTrack(points) {
      if (!mapRef.current) return
      const latlngs = points.map((p) => [p.lat, p.lng])
      if (!polylineRef.current) {
        polylineRef.current = L.polyline(latlngs, {
          color: userColor,
          weight: 4,
          opacity: 0.85,
          lineJoin: 'round',
          lineCap: 'round',
        }).addTo(mapRef.current)
      } else {
        polylineRef.current.setLatLngs(latlngs)
      }
    },
    clearTrack() {
      if (polylineRef.current) {
        polylineRef.current.setLatLngs([])
      }
      if (markersRef.current.gps) {
        markersRef.current.gps.remove()
        markersRef.current.gps = null
      }
    },
    centerOn(lat, lng, zoom = 16) {
      mapRef.current?.setView([lat, lng], zoom, { animate: true })
    },
    fitZone(points) {
      if (!mapRef.current || !points?.length) return
      const latlngs = points.map((p) => [p.lat, p.lng])
      const bounds = L.latLngBounds(latlngs)
      mapRef.current.flyToBounds(bounds, { padding: [48, 48], animate: true, duration: 1.2 })
    },
    updateOtherPlayer(userId, lat, lng, color, username, gender = 'male') {
      if (!mapRef.current) return
      const pos = [lat, lng]
      if (otherPlayersRef.current[userId]) {
        otherPlayersRef.current[userId].setLatLng(pos)
      } else {
        const icon = L.divIcon({
          className: '',
          html: personMarkerHtml(color, gender, username),
          iconSize: [110, 70],
          iconAnchor: [55, 70],
        })
        const marker = L.marker(pos, { icon, zIndexOffset: 900 })
          .addTo(mapRef.current)
        otherPlayersRef.current[userId] = marker
      }
    },
    removeOtherPlayer(userId) {
      if (otherPlayersRef.current[userId]) {
        otherPlayersRef.current[userId].remove()
        delete otherPlayersRef.current[userId]
      }
    },
    clearOtherPlayers() {
      Object.keys(otherPlayersRef.current).forEach((id) => {
        otherPlayersRef.current[id].remove()
      })
      otherPlayersRef.current = {}
    },
  }))

  // Init map
  useEffect(() => {
    if (mapRef.current) return
    const map = L.map(containerRef.current, {
      center: ALBANIA_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    })
    L.control.zoom({ position: 'bottomright' }).addTo(map)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Render zones
  useEffect(() => {
    if (!mapRef.current) return

    // Remove old zone layers and labels
    zoneLayersRef.current.forEach((l) => l.remove())
    labelLayersRef.current.forEach((l) => l.remove())
    zoneLayersRef.current = []
    labelLayersRef.current = []

    zones.forEach((zone) => {
      const pts = zone.points_json
      if (!pts || pts.length < 3) return

      const latlngs = pts.map((p) => [p.lat, p.lng])
      const color = zone.color || '#38BDF8'
      const username = zone.username || ''

      const polygon = L.polygon(latlngs, {
        color,
        weight: 3,
        opacity: 1,
        fillColor: color,
        fillOpacity: 0.4,
        lineJoin: 'round',
      }).addTo(mapRef.current)
      zoneLayersRef.current.push(polygon)

      // Username label at zone center
      if (username) {
        const center = L.latLngBounds(latlngs).getCenter()
        const label = L.marker(center, {
          icon: L.divIcon({
            className: '',
            html: `<div style="
              transform: translate(-50%, -50%);
              background: rgba(10,15,30,0.82);
              border: 1px solid ${color}77;
              border-radius: 6px;
              padding: 3px 9px;
              color: ${color};
              font-family: 'Barlow Condensed', sans-serif;
              font-size: 12px;
              font-weight: 700;
              letter-spacing: 0.07em;
              white-space: nowrap;
              pointer-events: none;
              box-shadow: 0 2px 10px rgba(0,0,0,0.5);
              backdrop-filter: blur(6px);
            ">${username}</div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          interactive: false,
          zIndexOffset: -50,
        }).addTo(mapRef.current)
        labelLayersRef.current.push(label)
      }
    })
  }, [zones])

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        zIndex: 0,
      }}
    />
  )
})

export default MapView

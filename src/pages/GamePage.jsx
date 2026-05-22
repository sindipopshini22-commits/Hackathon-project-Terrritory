import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import MapView from '../components/MapView.jsx'
import StartStopControls from '../components/StartStopControls.jsx'
import UserBadge from '../components/UserBadge.jsx'
import MiniLeaderboard from '../components/MiniLeaderboard.jsx'
import { startGPSTracking } from '../services/gpsService.js'
import { saveZone, loadAllZones, loadLeaderboard, migrateAllZones } from '../services/zoneService.js'
import { supabase } from '../services/supabaseClient.js'
import {
  calculateTotalDistance,
  calculateSpeedKmH,
  calculateDistance,
  getMovementType,
  shouldAddPoint,
  canCreateZone,
  formatDistance,
  formatElapsed,
  MOVEMENT_LABELS,
  MOVEMENT_COLORS,
} from '../utils/geoUtils.js'
import ChatModule from '../components/ChatModule.jsx'
import GroupSystem from '../components/GroupSystem.jsx'
import RoomManager from '../components/RoomManager.jsx'
import MobileNav from '../components/MobileNav.jsx'

export default function GamePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('territory_user')) } catch { return null }
  })()

  const mapRef = useRef(null)
  const stopGPSRef = useRef(null)
  const startTimeRef = useRef(null)
  const timerRef = useRef(null)
  const lastPointRef = useRef(null)
  const channelRef = useRef(null)
  const trackingRef = useRef(false)
  const trackPointsRef = useRef([]) // synchronous mirror of trackPoints — readable inside useCallback

  const [tracking, setTracking] = useState(false)
  const [gpsStatus, setGpsStatus] = useState('idle')
  const [gpsError, setGpsError] = useState('')
  const [trackPoints, setTrackPoints] = useState([])
  const [zones, setZones] = useState([])
  const [totalDistance, setTotalDistance] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [currentSpeed, setCurrentSpeed] = useState(null)
  const [movementType, setMovementType] = useState('unknown')
  const [notification, setNotification] = useState(null)
  const [zoneReady, setZoneReady] = useState(false)
  const [distToStart, setDistToStart] = useState(null)
  const [saving, setSaving] = useState(false)
  const [migrating, setMigrating] = useState(false)
  const [leaderboard, setLeaderboard] = useState([])
  const [currentRoomId, setCurrentRoomId] = useState(null)
  const [currentGroupId, setCurrentGroupId] = useState(null)
  const [showSocial, setShowSocial] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [showMobileNav, setShowMobileNav] = useState(false)

  useEffect(() => {
    if (!user) { navigate('/'); return }
    loadAllZones(currentRoomId).then((z) => {
      setZones(z)
      const focusId = location.state?.focusUserId
      if (focusId) {
        const pts = z.filter((z) => z.user_id === focusId).flatMap((z) => z.points_json || [])
        if (pts.length) setTimeout(() => mapRef.current?.fitZone(pts), 600)
      }
    }).catch(() => setZones([]))
    loadLeaderboard(currentRoomId).then(setLeaderboard).catch(() => setLeaderboard([]))

    // Subscribe to real-time player positions (scoped by room)
    const timeouts = {}
    const topic = currentRoomId ? `player-positions-${currentRoomId}` : 'player-positions'
    const channel = supabase
      .channel(topic)
      .on('broadcast', { event: 'position' }, ({ payload }) => {
        if (!payload || payload.user_id === user.id) return
        mapRef.current?.updateOtherPlayer(payload.user_id, payload.lat, payload.lng, payload.color, payload.username, payload.gender)
        // Remove marker if no update in 20s
        clearTimeout(timeouts[payload.user_id])
        timeouts[payload.user_id] = setTimeout(() => {
          mapRef.current?.removeOtherPlayer(payload.user_id)
        }, 20000)
      })
      .on('broadcast', { event: 'leave' }, ({ payload }) => {
        if (payload?.user_id) {
          clearTimeout(timeouts[payload.user_id])
          mapRef.current?.removeOtherPlayer(payload.user_id)
        }
      })
      .subscribe()

    channelRef.current = channel
    return () => {
      Object.values(timeouts).forEach(clearTimeout)
      supabase.removeChannel(channel)
      // Clear other players from map when switching rooms
      mapRef.current?.clearOtherPlayers()
    }
  }, [currentRoomId])

  useEffect(() => {
    return () => {
      stopGPSRef.current?.()
      clearInterval(timerRef.current)
    }
  }, [])

  function showNotification(text, type = 'info', duration = 4000) {
    setNotification({ text, type })
    setTimeout(() => setNotification(null), duration)
  }

  function startTracking() {
    trackingRef.current = true
    trackPointsRef.current = []
    setTrackPoints([])
    setTotalDistance(0)
    setElapsed(0)
    setCurrentSpeed(null)
    setMovementType('unknown')
    setZoneReady(false)
    setDistToStart(null)
    lastPointRef.current = null
    setGpsError('')
    setTracking(true)
    startTimeRef.current = Date.now()
    timerRef.current = setInterval(() => setElapsed(Date.now() - startTimeRef.current), 1000)
    stopGPSRef.current = startGPSTracking({
      onStatus: setGpsStatus,
      onError: (msg) => {
        setGpsError(msg)
        setGpsStatus('error')
        stopTracking()
        showNotification(msg, 'error', 6000)
      },
      onPoint: handleGPSPoint,
    })
  }

  function stopTracking() {
    trackingRef.current = false
    trackPointsRef.current = []
    stopGPSRef.current?.()
    stopGPSRef.current = null
    clearInterval(timerRef.current)
    setTracking(false)
    setGpsStatus('idle')
    setZoneReady(false)
    setDistToStart(null)
    mapRef.current?.clearTrack()
    channelRef.current?.send({ type: 'broadcast', event: 'leave', payload: { user_id: user.id } })
  }

  const handleGPSPoint = useCallback((rawPoint) => {
    if (!trackingRef.current) return

    const currentPoints = trackPointsRef.current   // synchronous — no stale closure
    const lastPoint = lastPointRef.current
    const elapsedMs = Date.now() - startTimeRef.current

    let speed = null
    if (lastPoint) speed = calculateSpeedKmH(lastPoint, rawPoint)

    setCurrentSpeed(speed)
    setMovementType(getMovementType(speed))
    mapRef.current?.updateGPSMarker(rawPoint.lat, rawPoint.lng, user?.gender, user?.username)

    // ── Add point to track if it passes quality filters ──
    const { add } = shouldAddPoint(rawPoint, lastPoint, speed)
    let newPoints = currentPoints

    if (add) {
      newPoints = [...currentPoints, rawPoint]
      trackPointsRef.current = newPoints          // update ref immediately (sync)
      lastPointRef.current = rawPoint

      mapRef.current?.updateTrack(newPoints)
      if (newPoints.length === 1) mapRef.current?.centerOn(rawPoint.lat, rawPoint.lng, 17)

      channelRef.current?.send({
        type: 'broadcast', event: 'position',
        payload: { user_id: user.id, username: user.username, color: user.color, gender: user.gender, lat: rawPoint.lat, lng: rawPoint.lng },
      })

      const dist = calculateTotalDistance(newPoints)
      setTotalDistance(dist)
      setTrackPoints(newPoints)
    }

    // ── Evaluate zone readiness on EVERY GPS reading ──
    // Uses rawPoint for loop closure so zone activates even when user
    // stands still at start (no new track points would be added there).
    if (newPoints.length >= 10) {
      const totalDist = calculateTotalDistance(newPoints)
      const { canCreate } = canCreateZone({
        points: newPoints,
        elapsedMs,
        totalDistanceM: totalDist,
        speedKmH: speed,
        currentPoint: rawPoint,
      })
      setZoneReady(canCreate)

      // Keep distToStart in sync for the ZoneProgress display
      if (newPoints[0]) setDistToStart(calculateDistance(newPoints[0], rawPoint))
    }
  }, [])

  function handleStop() {
    stopTracking()
  }

  async function handleCreateZone() {
    await createZone()
  }

  async function createZone() {
    if (saving) return
    setSaving(true)
    try {
      const { zone, takenCount } = await saveZone({ userId: user.id, roomId: currentRoomId, points: trackPoints, color: user.color })
      const [fresh, lb] = await Promise.all([loadAllZones(currentRoomId), loadLeaderboard(currentRoomId)])
      setZones(fresh)
      setLeaderboard(lb)
      stopTracking()
      const msg = takenCount > 0
        ? `Zona u krijua! Morët ${takenCount} zonë nga kundërshtarët! 🔥`
        : 'Zona u krijua me sukses!'
      showNotification(msg, 'success', 5000)
    } catch (err) {
      showNotification('Gabim gjatë ruajtjes: ' + (err.message || 'Kontrollo lidhjen.'), 'error', 6000)
    } finally {
      setSaving(false)
    }
  }

  function logout() {
    localStorage.removeItem('territory_user')
    navigate('/')
  }

  async function handleMigrate() {
    if (migrating) return
    setMigrating(true)
    try {
      const { migrated } = await migrateAllZones()
      const [fresh, lb] = await Promise.all([loadAllZones(currentRoomId), loadLeaderboard(currentRoomId)])
      setZones(fresh)
      setLeaderboard(lb)
      showNotification(
        migrated > 0 ? `U bashkuan zonat për ${migrated} lojtarë! ✓` : 'Zonat janë tashmë të bashkuara.',
        'success', 4000
      )
    } catch (err) {
      showNotification('Gabim migrimi: ' + (err.message || 'Kontrollo DELETE policy.'), 'error', 6000)
    } finally {
      setMigrating(false)
    }
  }

  const speedDisplay = currentSpeed !== null ? `${currentSpeed.toFixed(1)}` : '—'
  const mLabel = MOVEMENT_LABELS[movementType] || '—'
  const mColor = MOVEMENT_COLORS[movementType] || '#94A3B8'

  const gpsInfo = {
    idle: { text: 'Gati', color: '#475569', dot: false },
    acquiring: { text: 'Gjej GPS...', color: '#F97316', dot: true },
    active: { text: 'GPS Aktiv', color: '#22C55E', dot: true },
    error: { text: 'Gabim', color: '#EF4444', dot: false },
  }[gpsStatus] || { text: '—', color: '#475569', dot: false }

  return (
    <div style={s.root}>
      {/* Header */}
      <div style={s.header}>
        <UserBadge user={user} />
        <div style={s.gpsChip}>
          <div style={{
            ...s.gpsDot,
            background: gpsInfo.color,
            animation: gpsInfo.dot ? 'blink 1.8s ease-in-out infinite' : 'none',
          }} />
          <span style={{ ...s.gpsText, color: gpsInfo.color }}>{gpsInfo.text}</span>
          {currentSpeed !== null && (
            <>
              <div style={s.dividerLine} />
              <span style={{ ...s.gpsText, color: mColor }}>{speedDisplay} km/h</span>
            </>
          )}
        </div>
        <div style={s.headerRight}>
          {/* Desktop buttons — hidden on mobile via CSS */}
          <div className="header-desktop-btns" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => {
                const myZones = zones.filter((z) => z.user_id === user?.id)
                if (!myZones.length) return
                const pts = myZones.flatMap((z) => z.points_json || [])
                if (pts.length) mapRef.current?.fitZone(pts)
              }}
              style={s.iconBtn}
              title="Zona ime"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/>
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
                <circle cx="12" cy="12" r="9" opacity="0.35"/>
              </svg>
            </button>
            <button
              type="button"
              onClick={() => { setShowSocial(v => !v); setShowChat(false) }}
              style={{
                ...s.iconBtn,
                borderColor: showSocial ? 'rgba(56,189,248,0.6)' : 'rgba(56,189,248,0.2)',
                background: showSocial ? 'rgba(56,189,248,0.15)' : 'rgba(56,189,248,0.08)',
              }}
              title="Social"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </button>
            <button
              type="button"
              onClick={() => { setShowChat(v => !v); setShowSocial(false) }}
              style={{
                ...s.iconBtn,
                borderColor: showChat ? 'rgba(56,189,248,0.6)' : 'rgba(56,189,248,0.2)',
                background: showChat ? 'rgba(56,189,248,0.15)' : 'rgba(56,189,248,0.08)',
              }}
              title="Chat"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </button>
            <button type="button" onClick={logout} style={{ ...s.iconBtn, ...s.iconBtnRed }} title="Dil">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>

          {/* Hamburger — visible only on mobile via CSS */}
          <button
            type="button"
            className="header-hamburger"
            onClick={() => setShowMobileNav(true)}
            style={s.iconBtn}
            title="Menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Map */}
      <div style={s.mapWrap}>
        <MapView ref={mapRef} zones={zones} userColor={user?.color || '#38BDF8'} />

        {/* Social Side Panel */}
        <div className={`social-panel ${showSocial ? 'open' : ''}`}>
          <GroupSystem user={user} onGroupUpdate={(g) => setCurrentGroupId(g?.id)} />
          <RoomManager user={user} currentRoomId={currentRoomId} onRoomSelect={setCurrentRoomId} />
        </div>

        {/* Chat Panel — controlled by header button */}
        <div className={`chat-container ${showChat ? 'open' : ''}`}>
          <ChatModule
            user={user}
            roomId={currentRoomId}
            groupId={currentGroupId}
            isOpen={showChat}
            onToggle={(v) => setShowChat(typeof v === 'boolean' ? v : !showChat)}
          />
        </div>

        {/* Notification */}
        {notification && (
          <div style={{
            ...s.notification,
            background: notification.type === 'success'
              ? 'linear-gradient(135deg, rgba(34,197,94,0.97), rgba(22,163,74,0.97))'
              : notification.type === 'error'
              ? 'linear-gradient(135deg, rgba(239,68,68,0.97), rgba(185,28,28,0.97))'
              : notification.type === 'warning'
              ? 'linear-gradient(135deg, rgba(249,115,22,0.97), rgba(194,65,12,0.97))'
              : 'linear-gradient(135deg, rgba(56,189,248,0.97), rgba(14,165,233,0.97))',
          }}>
            <span style={s.notifIcon}>
              {notification.type === 'success' ? '✓' : notification.type === 'error' ? '✕' : notification.type === 'warning' ? '!' : 'i'}
            </span>
            {notification.text}
          </div>
        )}

        {/* GPS Error */}
        {gpsError && !tracking && (
          <div style={s.errorOverlay}>
            <span style={{ fontSize: '20px' }}>📡</span>
            <span style={s.errorText}>{gpsError}</span>
          </div>
        )}

        {/* Mini leaderboard */}
        <MiniLeaderboard
          entries={leaderboard}
          currentUserId={user?.id}
          onViewAll={() => navigate('/leaderboard')}
          onSelectPlayer={(userId) => {
            const userZones = zones.filter((z) => z.user_id === userId)
            if (!userZones.length) return
            // Merge all points of the user's zones for fitting bounds
            const allPoints = userZones.flatMap((z) => z.points_json || [])
            mapRef.current?.fitZone(allPoints)
          }}
        />

        {/* Zone count badge — bottom-left, clear of leaderboard and chat */}
        {zones.length > 0 && (
          <div style={s.zoneBadge}>
            <span style={s.zoneBadgeNum}>{zones.length}</span>
            <span style={s.zoneBadgeLabel}>zona</span>
          </div>
        )}

      </div>

      {/* Bottom panel */}
      <div style={s.bottomPanel}>

        {/* Stats */}
        <div style={s.statsRow}>
          <StatCard
            value={formatDistance(totalDistance)}
            label="Distancë"
            active={tracking}
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0"/><path d="M12 8v4l3 3"/>
              </svg>
            }
          />
          <StatCard
            value={trackPoints.length}
            label="Pika GPS"
            active={tracking}
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/>
              </svg>
            }
          />
          <StatCard
            value={formatElapsed(elapsed)}
            label="Kohë"
            active={tracking}
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
              </svg>
            }
          />
          <StatCard
            value={mLabel}
            label="Lëvizja"
            active={tracking}
            valueColor={tracking ? mColor : undefined}
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
              </svg>
            }
          />
        </div>

        {/* Zone progress */}
        {tracking && !zoneReady && (
          <div style={s.progressWrap}>
            <ZoneProgress
              points={trackPoints}
              elapsed={elapsed}
              totalDist={totalDistance}
              distToStart={distToStart}
            />
          </div>
        )}

        {/* Controls */}
        <StartStopControls
          tracking={tracking}
          onStart={startTracking}
          onStop={handleStop}
          onCreateZone={handleCreateZone}
          zoneReady={zoneReady}
          saving={saving}
        />

        {/* Migration — compact link, one-time admin use */}
        <div style={{ textAlign: 'center' }}>
          <button
            onClick={handleMigrate}
            disabled={migrating || tracking}
            style={{
              background: 'none', border: 'none', padding: '2px 8px',
              color: migrating ? '#EAB308' : '#475569',
              fontFamily: "'Barlow', sans-serif", fontSize: '11px',
              cursor: migrating ? 'default' : 'pointer',
              opacity: tracking ? 0.3 : 1,
              display: 'inline-flex', alignItems: 'center', gap: '5px',
            }}
          >
            {migrating
              ? <><span style={{ width: 10, height: 10, border: '1.5px solid rgba(234,179,8,0.3)', borderTop: '1.5px solid #EAB308', borderRadius: '50%', animation: 'spin 0.65s linear infinite', display: 'inline-block' }} /> Bashko zonat...</>
              : '⚡ bashko zonat (migrim)'
            }
          </button>
        </div>
      </div>

      {/* Mobile nav drawer */}
      <MobileNav
        isOpen={showMobileNav}
        onClose={() => setShowMobileNav(false)}
        user={user}
        onFocusZone={() => {
          const myZones = zones.filter((z) => z.user_id === user?.id)
          if (!myZones.length) return
          const pts = myZones.flatMap((z) => z.points_json || [])
          if (pts.length) mapRef.current?.fitZone(pts)
        }}
        showSocial={showSocial}
        onToggleSocial={() => { setShowSocial(v => !v); setShowChat(false) }}
        showChat={showChat}
        onToggleChat={() => { setShowChat(v => !v); setShowSocial(false) }}
        onLogout={logout}
      />
    </div>
  )
}

function StatCard({ value, label, active, valueColor, icon }) {
  return (
    <div style={{
      ...sc.card,
      borderColor: active ? 'rgba(56,189,248,0.15)' : 'rgba(255,255,255,0.05)',
    }}>
      <div style={{ ...sc.icon, color: active ? '#38BDF8' : '#334155' }}>{icon}</div>
      <span style={{ ...sc.value, color: valueColor || (active ? '#F1F5F9' : '#475569') }}>{value}</span>
      <span style={sc.label}>{label}</span>
    </div>
  )
}

const sc = {
  card: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '3px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.05)',
    borderRadius: '12px',
    padding: '10px 4px 8px',
    transition: 'border-color 0.3s',
  },
  icon: {
    marginBottom: '2px',
    transition: 'color 0.3s',
  },
  value: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '16px',
    lineHeight: 1,
    letterSpacing: '0.02em',
    transition: 'color 0.3s',
  },
  label: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '9px',
    color: '#334155',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
  },
}

function ZoneProgress({ points, elapsed, totalDist, distToStart }) {
  const loopDone = distToStart !== null && distToStart <= 25
  const conditions = [
    { done: points.length >= 10, val: `${points.length}/10`, label: 'pika' },
    { done: elapsed >= 60000, val: `${Math.floor(elapsed / 1000)}s/60s`, label: 'kohë' },
    { done: totalDist >= 100, val: `${totalDist.toFixed(0)}m/100m`, label: 'dist' },
    {
      done: loopDone,
      val: distToStart !== null ? `${distToStart.toFixed(0)}m` : '—',
      label: '↩ <25m',
    },
  ]
  return (
    <div style={zp.wrap}>
      {conditions.map((c, i) => (
        <div key={i} style={{ ...zp.item, color: c.done ? '#22C55E' : '#475569' }}>
          <span style={{ ...zp.dot, background: c.done ? '#22C55E' : '#1A2540', borderColor: c.done ? '#22C55E' : '#334155' }} />
          <span style={zp.val}>{c.val}</span>
          <span style={zp.lbl}>{c.label}</span>
        </div>
      ))}
    </div>
  )
}

const zp = {
  wrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap',
    padding: '10px 12px',
    background: 'rgba(56,189,248,0.04)',
    border: '1px solid rgba(56,189,248,0.1)',
    borderRadius: '10px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '12px',
    fontWeight: 600,
    letterSpacing: '0.03em',
  },
  dot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    border: '1.5px solid',
    flexShrink: 0,
    transition: 'background 0.3s, border-color 0.3s',
  },
  val: { fontWeight: 700 },
  lbl: { opacity: 0.6, fontSize: '11px' },
}

const s = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    background: '#0A0F1E',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    paddingTop: 'max(12px, calc(env(safe-area-inset-top) + 8px))',
    paddingBottom: '10px',
    paddingLeft: '14px',
    paddingRight: '14px',
    background: 'rgba(10,15,30,0.95)',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    zIndex: 10,
    flexShrink: 0,
  },
  gpsChip: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: '20px',
    padding: '5px 11px',
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  gpsDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    flexShrink: 0,
  },
  gpsText: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '12px',
    fontWeight: 700,
    letterSpacing: '0.05em',
    whiteSpace: 'nowrap',
  },
  dividerLine: {
    width: '1px',
    height: '12px',
    background: 'rgba(255,255,255,0.1)',
    flexShrink: 0,
    marginLeft: '2px',
    marginRight: '2px',
  },
  headerRight: {
    display: 'flex',
    gap: '6px',
    alignItems: 'center',
    flexShrink: 0,
  },
  iconBtn: {
    width: '38px',
    height: '38px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(56,189,248,0.08)',
    border: '1px solid rgba(56,189,248,0.2)',
    borderRadius: '10px',
    color: '#38BDF8',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  iconBtnRed: {
    background: 'rgba(239,68,68,0.07)',
    border: '1px solid rgba(239,68,68,0.18)',
    color: '#EF4444',
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    minHeight: 0,
  },
  notification: {
    position: 'absolute',
    top: '12px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 1000,
    padding: '12px 18px',
    borderRadius: '14px',
    color: '#fff',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '14px',
    letterSpacing: '0.04em',
    boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
    animation: 'slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
    whiteSpace: 'nowrap',
    maxWidth: '90vw',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  notifIcon: {
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.2)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '13px',
    fontWeight: 900,
    flexShrink: 0,
  },
  errorOverlay: {
    position: 'absolute',
    bottom: '12px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 1000,
    background: 'rgba(239,68,68,0.92)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    borderRadius: '12px',
    padding: '10px 16px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    maxWidth: '90vw',
  },
  errorText: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '13px',
    color: '#fff',
  },
  zoneBadge: {
    position: 'absolute',
    bottom: '12px',
    left: '12px',
    zIndex: 500,
    background: 'rgba(10,15,30,0.85)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    border: '1px solid rgba(56,189,248,0.2)',
    borderRadius: '10px',
    padding: '5px 9px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1px',
  },
  zoneBadgeNum: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 900,
    fontSize: '18px',
    color: '#38BDF8',
    lineHeight: 1,
  },
  zoneBadgeLabel: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '9px',
    color: '#475569',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  bottomPanel: {
    background: 'rgba(10,15,30,0.97)',
    borderTop: '1px solid rgba(255,255,255,0.05)',
    paddingTop: '12px',
    paddingBottom: 'max(20px, calc(env(safe-area-inset-bottom) + 12px))',
    paddingLeft: '14px',
    paddingRight: '14px',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    zIndex: 10,
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
  },
  statsRow: {
    display: 'flex',
    gap: '6px',
  },
  progressWrap: {
    marginTop: '-2px',
  },
}

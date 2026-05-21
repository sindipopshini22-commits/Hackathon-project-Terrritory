import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import LeaderboardTable from '../components/LeaderboardTable.jsx'
import { loadLeaderboard } from '../services/zoneService.js'
import { formatArea } from '../utils/geoUtils.js'

export default function LeaderboardPage() {
  const navigate = useNavigate()
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('territory_user')) } catch { return null }
  })()

  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) { navigate('/'); return }
    loadLeaderboard()
      .then(setEntries)
      .catch((e) => setError(e.message || 'Gabim gjatë ngarkimit.'))
      .finally(() => setLoading(false))
  }, [])

  const totalZones = entries.reduce((a, b) => a + b.zone_count, 0)
  const totalArea = entries.reduce((a, b) => a + (b.total_area || 0), 0)

  return (
    <div style={s.root}>
      {/* Header */}
      <div style={s.header}>
        <button onClick={() => navigate('/game')} style={s.backBtn}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </button>
        <div style={s.headerCenter}>
          <h1 style={s.title}>LEADERBOARD</h1>
          <p style={s.subtitle}>Kush sundon Shqipërinë?</p>
        </div>
        <div style={{ width: '40px' }} />
      </div>

      {/* Content */}
      <div style={s.content}>
        {loading ? (
          <div style={s.loadingWrap}>
            <div style={s.spinner} />
            <span style={s.loadingText}>Duke ngarkuar...</span>
          </div>
        ) : error ? (
          <div style={s.errorBox}>
            <span style={{ fontSize: '24px' }}>⚠️</span>
            <span style={s.errorText}>{error}</span>
          </div>
        ) : (
          <>
            {/* Total zones summary */}
            <div style={s.summaryCard}>
              <div style={s.summaryLeft}>
                <span style={s.summaryNum}>{formatArea(totalArea)}</span>
                <span style={s.summaryLabel}>sipërfaqe totale</span>
              </div>
              <div style={s.summaryRight}>
                <span style={s.summaryPlayers}>{entries.length}</span>
                <span style={s.summaryPlayersLabel}>lojtarë</span>
              </div>
              <div style={s.summaryGlow} />
            </div>

            <LeaderboardTable
              entries={entries}
              currentUserId={user?.id}
              onSelect={(userId) => navigate('/game', { state: { focusUserId: userId } })}
            />
          </>
        )}
      </div>
    </div>
  )
}

const s = {
  root: {
    height: '100dvh',
    background: '#0A0F1E',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 'max(14px, calc(env(safe-area-inset-top) + 10px))',
    paddingBottom: '14px',
    paddingLeft: '14px',
    paddingRight: '14px',
    background: 'rgba(10,15,30,0.95)',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    flexShrink: 0,
  },
  backBtn: {
    width: '40px',
    height: '40px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '10px',
    color: '#94A3B8',
    cursor: 'pointer',
    flexShrink: 0,
  },
  headerCenter: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '2px',
  },
  title: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 900,
    fontSize: '22px',
    letterSpacing: '0.12em',
    background: 'linear-gradient(135deg, #F1F5F9, #38BDF8)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
  },
  subtitle: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '11px',
    color: '#334155',
    letterSpacing: '0.08em',
    fontWeight: 600,
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: '14px',
    paddingBottom: 'max(20px, calc(env(safe-area-inset-bottom) + 14px))',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  loadingWrap: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
    padding: '80px 0',
  },
  spinner: {
    width: '36px',
    height: '36px',
    border: '3px solid rgba(56,189,248,0.15)',
    borderTop: '3px solid #38BDF8',
    borderRadius: '50%',
    animation: 'spin 0.7s linear infinite',
  },
  loadingText: {
    fontFamily: "'Barlow Condensed', sans-serif",
    color: '#334155',
    fontSize: '14px',
    letterSpacing: '0.08em',
    fontWeight: 600,
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.2)',
    borderRadius: '14px',
    padding: '18px',
  },
  errorText: {
    color: '#FCA5A5',
    fontFamily: "'Barlow', sans-serif",
    fontSize: '14px',
  },
  summaryCard: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: 'rgba(19,28,46,0.9)',
    border: '1px solid rgba(56,189,248,0.15)',
    borderRadius: '16px',
    padding: '16px 20px',
    overflow: 'hidden',
  },
  summaryLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  summaryNum: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 900,
    fontSize: '36px',
    color: '#22C55E',
    lineHeight: 1,
  },
  summaryLabel: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '12px',
    color: '#475569',
    letterSpacing: '0.04em',
  },
  summaryRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '2px',
  },
  summaryPlayers: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 900,
    fontSize: '36px',
    color: '#38BDF8',
    lineHeight: 1,
  },
  summaryPlayersLabel: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '12px',
    color: '#475569',
    letterSpacing: '0.04em',
  },
  summaryGlow: {
    position: 'absolute',
    top: '-40px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '200px',
    height: '100px',
    background: 'radial-gradient(ellipse, rgba(56,189,248,0.08) 0%, transparent 70%)',
    pointerEvents: 'none',
  },
}

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loginOrCreate } from '../services/zoneService.js'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [focused, setFocused] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    const trimmed = username.trim()
    if (!trimmed) { setError('Shkruaj një username.'); return }
    setLoading(true)
    setError('')
    try {
      const user = await loginOrCreate(trimmed)
      localStorage.setItem('territory_user', JSON.stringify(user))
      navigate('/game')
    } catch (err) {
      setError(err.message || 'Gabim gjatë hyrjes.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.root}>
      {/* Background layers */}
      <div style={s.bgGlow1} />
      <div style={s.bgGlow2} />
      <div style={s.grid} />

      {/* Floating decorative rings */}
      <div style={s.ring1} />
      <div style={s.ring2} />

      <div style={s.container}>
        {/* Logo */}
        <div style={s.logoSection}>
          <div style={s.iconWrap}>
            <div style={s.iconOuter} />
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" style={s.iconSvg}>
              <circle cx="24" cy="24" r="20" stroke="#38BDF8" strokeWidth="1.5" opacity="0.4"/>
              <circle cx="24" cy="24" r="13" stroke="#38BDF8" strokeWidth="1" opacity="0.6"/>
              <circle cx="24" cy="24" r="6" fill="#38BDF8" opacity="0.9"/>
              <line x1="24" y1="4" x2="24" y2="10" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round"/>
              <line x1="24" y1="38" x2="24" y2="44" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round"/>
              <line x1="4" y1="24" x2="10" y2="24" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round"/>
              <line x1="38" y1="24" x2="44" y2="24" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>

          <h1 style={s.title}>TERRITORY</h1>
          <p style={s.tagline}>ZONA JOTE · SHQIPËRI</p>
        </div>

        {/* Card */}
        <div style={s.card}>
          <form onSubmit={handleSubmit} style={s.form}>
            <div style={s.fieldGroup}>
              <label style={s.label}>USERNAME</label>
              <div style={{ ...s.inputWrap, ...(focused ? s.inputWrapFocused : {}) }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={focused ? '#38BDF8' : '#475569'} strokeWidth="2" style={{ flexShrink: 0, transition: 'stroke 0.2s' }}>
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
                <input
                  style={s.input}
                  type="text"
                  placeholder="fut emrin tënd..."
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setError('') }}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  maxLength={32}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                />
              </div>
            </div>

            {error && (
              <div style={s.errorBox}>
                <span style={s.errorIcon}>!</span>
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} style={{ ...s.btn, opacity: loading ? 0.8 : 1 }}>
              {loading ? (
                <span style={s.spinner} />
              ) : (
                <>
                  <span>HYR NË LOJË</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M5 12h14M12 5l7 7-7 7"/>
                  </svg>
                </>
              )}
            </button>
          </form>

          <p style={s.hint}>Nëse nuk ke llogari, krijohet automatikisht.</p>

          <div style={s.chips}>
            {[
              { icon: '📍', label: 'GPS Live' },
              { icon: '🗺️', label: 'Zona Reale' },
              { icon: '🏆', label: 'Leaderboard' },
            ].map((c) => (
              <div key={c.label} style={s.chip}>
                <span>{c.icon}</span>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const s = {
  root: {
    minHeight: '100dvh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0A0F1E',
    position: 'relative',
    overflow: 'hidden',
    paddingTop: 'max(20px, env(safe-area-inset-top))',
    paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
    paddingLeft: '20px',
    paddingRight: '20px',
  },
  bgGlow1: {
    position: 'absolute',
    top: '-20%',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '140%',
    height: '60%',
    background: 'radial-gradient(ellipse, rgba(56,189,248,0.1) 0%, transparent 65%)',
    pointerEvents: 'none',
  },
  bgGlow2: {
    position: 'absolute',
    bottom: '-10%',
    right: '-20%',
    width: '80%',
    height: '50%',
    background: 'radial-gradient(ellipse, rgba(34,197,94,0.06) 0%, transparent 65%)',
    pointerEvents: 'none',
  },
  grid: {
    position: 'absolute',
    inset: 0,
    backgroundImage: `
      linear-gradient(rgba(56,189,248,0.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(56,189,248,0.035) 1px, transparent 1px)
    `,
    backgroundSize: '44px 44px',
    pointerEvents: 'none',
  },
  ring1: {
    position: 'absolute',
    top: '10%',
    right: '-60px',
    width: '200px',
    height: '200px',
    borderRadius: '50%',
    border: '1px solid rgba(56,189,248,0.06)',
    pointerEvents: 'none',
  },
  ring2: {
    position: 'absolute',
    bottom: '15%',
    left: '-80px',
    width: '260px',
    height: '260px',
    borderRadius: '50%',
    border: '1px solid rgba(56,189,248,0.04)',
    pointerEvents: 'none',
  },
  container: {
    position: 'relative',
    width: '100%',
    maxWidth: '420px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '28px',
    animation: 'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
  },
  logoSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
  },
  iconWrap: {
    position: 'relative',
    width: '80px',
    height: '80px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOuter: {
    position: 'absolute',
    inset: 0,
    borderRadius: '50%',
    background: 'rgba(56,189,248,0.08)',
    border: '1px solid rgba(56,189,248,0.2)',
    animation: 'glow 2.5s ease-in-out infinite',
  },
  iconSvg: {
    animation: 'float 3s ease-in-out infinite',
    position: 'relative',
    zIndex: 1,
  },
  title: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '52px',
    fontWeight: 900,
    letterSpacing: '0.14em',
    lineHeight: 1,
    background: 'linear-gradient(135deg, #F1F5F9 0%, #38BDF8 60%, #0EA5E9 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
  },
  tagline: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '12px',
    fontWeight: 600,
    letterSpacing: '0.2em',
    color: '#38BDF8',
    opacity: 0.7,
  },
  card: {
    width: '100%',
    background: 'rgba(19,28,46,0.8)',
    backdropFilter: 'blur(24px)',
    WebkitBackdropFilter: 'blur(24px)',
    border: '1px solid rgba(56,189,248,0.12)',
    borderRadius: '24px',
    padding: '28px 24px',
    boxShadow: '0 32px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03), inset 0 1px 0 rgba(255,255,255,0.05)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  label: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.16em',
    color: '#475569',
  },
  inputWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(10,15,30,0.8)',
    border: '1.5px solid rgba(255,255,255,0.08)',
    borderRadius: '12px',
    padding: '0 16px',
    height: '52px',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  },
  inputWrapFocused: {
    borderColor: 'rgba(56,189,248,0.5)',
    boxShadow: '0 0 0 3px rgba(56,189,248,0.08)',
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: '#F1F5F9',
    fontSize: '16px',
    fontFamily: "'Barlow', sans-serif",
    height: '100%',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.25)',
    borderRadius: '10px',
    padding: '12px 14px',
    fontSize: '14px',
    color: '#FCA5A5',
    fontFamily: "'Barlow', sans-serif",
  },
  errorIcon: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    background: 'rgba(239,68,68,0.3)',
    border: '1px solid rgba(239,68,68,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '12px',
    fontWeight: 700,
    color: '#EF4444',
    flexShrink: 0,
  },
  btn: {
    width: '100%',
    height: '54px',
    background: 'linear-gradient(135deg, #38BDF8 0%, #0EA5E9 100%)',
    color: '#0A0F1E',
    border: 'none',
    borderRadius: '13px',
    fontSize: '17px',
    fontWeight: 900,
    letterSpacing: '0.08em',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    marginTop: '4px',
    boxShadow: '0 4px 24px rgba(56,189,248,0.4)',
    transition: 'transform 0.1s, box-shadow 0.2s',
    fontFamily: "'Barlow Condensed', sans-serif",
  },
  spinner: {
    display: 'inline-block',
    width: '20px',
    height: '20px',
    border: '2.5px solid rgba(10,15,30,0.2)',
    borderTop: '2.5px solid #0A0F1E',
    borderRadius: '50%',
    animation: 'spin 0.65s linear infinite',
  },
  hint: {
    textAlign: 'center',
    fontSize: '12px',
    color: '#334155',
    marginTop: '16px',
    fontFamily: "'Barlow', sans-serif",
    lineHeight: 1.5,
  },
  chips: {
    display: 'flex',
    justifyContent: 'center',
    gap: '8px',
    marginTop: '16px',
    flexWrap: 'wrap',
  },
  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    background: 'rgba(56,189,248,0.06)',
    border: '1px solid rgba(56,189,248,0.15)',
    borderRadius: '20px',
    padding: '5px 12px',
    fontSize: '11px',
    color: '#38BDF8',
    fontFamily: "'Barlow Condensed', sans-serif",
    letterSpacing: '0.06em',
    fontWeight: 600,
  },
}

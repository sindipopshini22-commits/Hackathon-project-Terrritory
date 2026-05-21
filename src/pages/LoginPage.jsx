import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { checkUserExists, registerUser, loginUser } from '../services/zoneService.js'

// 4-digit PIN input component
function PinInput({ value, onChange, label }) {
  const refs = [useRef(), useRef(), useRef(), useRef()]

  function handleChange(i, e) {
    const ch = e.target.value.replace(/\D/, '').slice(-1)
    const next = [...value]
    next[i] = ch
    onChange(next)
    if (ch && i < 3) refs[i + 1].current?.focus()
  }

  function handleKeyDown(i, e) {
    if (e.key === 'Backspace' && !value[i] && i > 0) {
      refs[i - 1].current?.focus()
    }
  }

  function handlePaste(e) {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4)
    if (text.length === 4) {
      onChange(text.split(''))
      refs[3].current?.focus()
    }
    e.preventDefault()
  }

  return (
    <div style={p.wrap}>
      {label && <label style={p.label}>{label}</label>}
      <div style={p.boxes}>
        {[0, 1, 2, 3].map((i) => (
          <input
            key={i}
            ref={refs[i]}
            type="tel"
            inputMode="numeric"
            maxLength={1}
            value={value[i]}
            onChange={(e) => handleChange(i, e)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            style={{
              ...p.box,
              borderColor: value[i] ? 'rgba(56,189,248,0.6)' : 'rgba(255,255,255,0.1)',
              background: value[i] ? 'rgba(56,189,248,0.08)' : 'rgba(10,15,30,0.8)',
            }}
          />
        ))}
      </div>
    </div>
  )
}

const p = {
  wrap: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.16em',
    color: '#475569',
  },
  boxes: { display: 'flex', gap: '8px', justifyContent: 'center' },
  box: {
    width: 'clamp(46px, 13vw, 56px)',
    height: 'clamp(52px, 14vw, 60px)',
    borderRadius: '12px',
    border: '1.5px solid',
    textAlign: 'center',
    fontSize: 'clamp(22px, 6vw, 28px)',
    fontWeight: 900,
    color: '#F1F5F9',
    fontFamily: "'Barlow Condensed', sans-serif",
    outline: 'none',
    transition: 'border-color 0.2s, background 0.2s',
    caretColor: 'transparent',
  },
}

// Main LoginPage
export default function LoginPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState('username')
  const [username, setUsername] = useState('')
  const [gender, setGender] = useState('male')
  const [pin, setPin] = useState(['', '', '', ''])
  const [pinConfirm, setPinConfirm] = useState(['', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // 'idle' | 'checking' | 'available' | 'taken'
  const [availability, setAvailability] = useState('idle')
  const debounceRef = useRef(null)

  useEffect(() => {
    const trimmed = username.trim().toLowerCase()
    if (trimmed.length < 2) { setAvailability('idle'); return }
    setAvailability('checking')
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      try {
        const exists = await checkUserExists(trimmed)
        setAvailability(exists ? 'taken' : 'available')
      } catch {
        setAvailability('idle')
      }
    }, 500)
    return () => clearTimeout(debounceRef.current)
  }, [username])

  async function handleCheckUsername() {
    const trimmed = username.trim().toLowerCase()
    if (trimmed.length < 3) { setError('Username duhet të ketë të paktën 3 karaktere.'); return }
    setLoading(true)
    setError('')
    try {
      const exists = await checkUserExists(trimmed)
      setStep(exists ? 'login' : 'register')
    } catch {
      setError('Problem me lidhjen. Provo sërish.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin() {
    const pinStr = pin.join('')
    if (pinStr.length < 4) { setError('Vendos 4 shifrat e PIN-it.'); return }
    setLoading(true)
    setError('')
    try {
      const user = await loginUser(username.trim().toLowerCase(), pinStr)
      localStorage.setItem('territory_user', JSON.stringify(user))
      navigate('/game')
    } catch (err) {
      const message = err?.message || err?.toString?.() || 'Gabim gjatë hyrjes.'
      const isNetworkError = message.toLowerCase().includes('failed to fetch') ||
                             message.toLowerCase().includes('networkerror') ||
                             message.toLowerCase().includes('load failed') ||
                             err instanceof TypeError
      setError(isNetworkError ? 'Nuk u lidh me serverin. Provo përsëri.' : message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister() {
    const pinStr = pin.join('')
    const pinCStr = pinConfirm.join('')
    if (pinStr.length < 4) { setError('Vendos 4 shifrat e PIN-it.'); return }
    if (pinStr !== pinCStr) { setError('PIN-et nuk përputhen.'); return }
    setLoading(true)
    setError('')
    try {
      const user = await registerUser(username.trim().toLowerCase(), gender, pinStr)
      localStorage.setItem('territory_user', JSON.stringify(user))
      navigate('/game')
    } catch (err) {
      const message = err?.message || err?.toString?.() || 'Gabim gjatë regjistrimit.'
      const isNetworkError = message.toLowerCase().includes('failed to fetch') ||
                             message.toLowerCase().includes('networkerror') ||
                             message.toLowerCase().includes('load failed') ||
                             err instanceof TypeError
      setError(isNetworkError ? 'Nuk u lidh me serverin. Provo përsëri.' : message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.root}>
      <div style={s.bgGlow1} />
      <div style={s.bgGlow2} />
      <div style={s.grid} />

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

          {/* STEP: USERNAME */}
          {step === 'username' && (
            <div style={s.stepWrap}>
              <h2 style={s.stepTitle}>FILLO LOJËN</h2>
              <p style={s.stepSub}>Shkruaj username-in tënd</p>
              <div style={s.field}>
                <label style={s.label}>USERNAME</label>
                <div style={{
                  ...s.inputWrap,
                  borderColor: availability === 'taken' ? 'rgba(239,68,68,0.5)'
                    : availability === 'available' ? 'rgba(34,197,94,0.5)'
                    : 'rgba(255,255,255,0.08)',
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2" style={{ flexShrink: 0 }}>
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                  <input
                    style={s.input}
                    type="text"
                    placeholder="min. 3 karaktere..."
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError('') }}
                    onKeyDown={(e) => e.key === 'Enter' && handleCheckUsername()}
                    maxLength={32}
                    autoComplete="off"
                    autoCapitalize="off"
                    autoFocus
                  />
                  {availability === 'checking' && <span style={s.availSpinner} />}
                  {availability === 'available' && <span style={{ fontSize: '18px' }}>✅</span>}
                  {availability === 'taken' && <span style={{ fontSize: '18px' }}>🔑</span>}
                </div>

                {/* Availability message */}
                {availability === 'taken' && (
                  <div style={{ ...s.availMsg, color: '#38BDF8' }}>
                    ✓ Username ekziston — kliko <strong>Vazhdo</strong> për të hyrë.
                  </div>
                )}
                {availability === 'available' && username.trim().length >= 3 && (
                  <div style={{ ...s.availMsg, color: '#22C55E' }}>
                    ✓ Username i disponueshëm — do të krijohet llogari e re.
                  </div>
                )}
                {username.trim().length > 0 && username.trim().length < 3 && (
                  <div style={s.availMsg}>
                    Duhen të paktën 3 karaktere.
                  </div>
                )}
              </div>
              {error && <div style={s.error}>{error}</div>}
              <button
                onClick={handleCheckUsername}
                disabled={loading || username.trim().length < 3 || availability === 'checking'}
                style={{
                  ...s.btn,
                  opacity: (loading || username.trim().length < 3 || availability === 'checking') ? 0.45 : 1,
                }}
              >
                {loading ? <span style={s.spinner} /> : <>Vazhdo <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></>}
              </button>
            </div>
          )}

          {/* STEP: LOGIN */}
          {step === 'login' && (
            <div style={s.stepWrap}>
              <div style={s.backRow}>
                <button onClick={() => { setStep('username'); setPin(['','','','']); setError('') }} style={s.backBtn}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </button>
                <span style={s.stepBadge}>KTHIM</span>
              </div>
              <p style={s.welcome}>Mirë se u ktheve,</p>
              <h2 style={s.welcomeName}>{username}</h2>
              <PinInput label="PIN-I JUAJ" value={pin} onChange={setPin} />
              {error && <div style={s.error}>{error}</div>}
              <button onClick={handleLogin} disabled={loading} style={s.btn}>
                {loading ? <span style={s.spinner} /> : 'HYR NË LOJË'}
              </button>
            </div>
          )}

          {/* STEP: REGISTER */}
          {step === 'register' && (
            <div style={s.stepWrap}>
              <div style={s.backRow}>
                <button onClick={() => { setStep('username'); setPin(['','','','']); setPinConfirm(['','','','']); setError('') }} style={s.backBtn}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </button>
                <span style={s.stepBadge}>REGJISTRIM I RI</span>
              </div>
              <h2 style={s.stepTitle}>{username}</h2>

              {/* Gender */}
              <div style={s.field}>
                <label style={s.label}>GJINIA</label>
                <div style={s.genderRow}>
                  <button
                    onClick={() => setGender('male')}
                    style={{ ...s.genderBtn, ...(gender === 'male' ? s.genderActive : {}) }}
                  >
                    <span style={{ fontSize: '28px' }}>🚶‍♂️</span>
                    <span>Mashkull</span>
                  </button>
                  <button
                    onClick={() => setGender('female')}
                    style={{ ...s.genderBtn, ...(gender === 'female' ? s.genderActive : {}) }}
                  >
                    <span style={{ fontSize: '28px' }}>🚶‍♀️</span>
                    <span>Femër</span>
                  </button>
                </div>
              </div>

              <PinInput label="KRIJO PIN (4 SHIFRA)" value={pin} onChange={setPin} />
              <PinInput label="KONFIRMO PIN" value={pinConfirm} onChange={setPinConfirm} />

              {error && <div style={s.error}>{error}</div>}
              <button onClick={handleRegister} disabled={loading} style={s.btn}>
                {loading ? <span style={s.spinner} /> : 'REGJISTROHU'}
              </button>
            </div>
          )}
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
    overflowX: 'hidden',
    paddingTop: 'max(24px, env(safe-area-inset-top))',
    paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
    paddingLeft: '20px',
    paddingRight: '20px',
  },
  bgGlow1: {
    position: 'fixed', top: '-20%', left: '50%', transform: 'translateX(-50%)',
    width: '140%', height: '60%',
    background: 'radial-gradient(ellipse, rgba(56,189,248,0.1) 0%, transparent 65%)',
    pointerEvents: 'none',
    zIndex: 0,
  },
  bgGlow2: {
    position: 'fixed', bottom: '-10%', right: '-20%',
    width: '80%', height: '50%',
    background: 'radial-gradient(ellipse, rgba(34,197,94,0.06) 0%, transparent 65%)',
    pointerEvents: 'none',
    zIndex: 0,
  },
  grid: {
    position: 'fixed', inset: 0,
    backgroundImage: `linear-gradient(rgba(56,189,248,0.035) 1px, transparent 1px),linear-gradient(90deg, rgba(56,189,248,0.035) 1px, transparent 1px)`,
    backgroundSize: '44px 44px',
    pointerEvents: 'none',
    zIndex: 0,
  },
  container: {
    position: 'relative', width: '100%', maxWidth: '420px',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px',
    animation: 'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
    zIndex: 1,
  },
  logoSection: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' },
  iconWrap: {
    position: 'relative', width: '62px', height: '62px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  iconOuter: {
    position: 'absolute', inset: 0, borderRadius: '50%',
    background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.2)',
    animation: 'glow 2.5s ease-in-out infinite',
  },
  iconSvg: { animation: 'float 3s ease-in-out infinite', position: 'relative', zIndex: 1 },
  title: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: 'clamp(36px, 10vw, 48px)', fontWeight: 900, letterSpacing: '0.14em', lineHeight: 1,
    background: 'linear-gradient(135deg, #F1F5F9 0%, #38BDF8 60%, #0EA5E9 100%)',
    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
  },
  tagline: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '11px', fontWeight: 600, letterSpacing: '0.2em', color: '#38BDF8', opacity: 0.7,
  },
  card: {
    width: '100%',
    background: 'rgba(19,28,46,0.9)',
    backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
    border: '1px solid rgba(56,189,248,0.12)',
    borderRadius: '22px', padding: 'clamp(18px, 5vw, 28px) clamp(16px, 5vw, 24px)',
    boxShadow: '0 32px 80px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)',
  },
  stepWrap: { display: 'flex', flexDirection: 'column', gap: '13px' },
  backRow: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '-2px' },
  backBtn: {
    width: '32px', height: '32px', borderRadius: '8px',
    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
    color: '#94A3B8', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  stepBadge: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '11px', fontWeight: 700, letterSpacing: '0.14em', color: '#38BDF8', opacity: 0.7,
  },
  stepTitle: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '24px', fontWeight: 900, letterSpacing: '0.06em', color: '#F1F5F9',
  },
  stepSub: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '13px', color: '#475569', marginTop: '-6px',
  },
  welcome: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '14px', color: '#64748B', marginBottom: '-8px',
  },
  welcomeName: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '28px', fontWeight: 900, color: '#38BDF8', letterSpacing: '0.06em',
  },
  field: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '11px', fontWeight: 700, letterSpacing: '0.16em', color: '#475569',
  },
  inputWrap: {
    display: 'flex', alignItems: 'center', gap: '10px',
    background: 'rgba(10,15,30,0.8)', border: '1.5px solid rgba(255,255,255,0.08)',
    borderRadius: '12px', padding: '0 16px', height: '50px',
  },
  input: {
    flex: 1, background: 'transparent', border: 'none',
    color: '#F1F5F9', fontSize: '16px', fontFamily: "'Barlow', sans-serif", height: '100%',
  },
  genderRow: { display: 'flex', gap: '10px' },
  genderBtn: {
    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px',
    padding: '10px 8px', borderRadius: '14px',
    background: 'rgba(255,255,255,0.03)', border: '1.5px solid rgba(255,255,255,0.08)',
    color: '#64748B', cursor: 'pointer',
    fontFamily: "'Barlow Condensed', sans-serif", fontSize: '13px', fontWeight: 700, letterSpacing: '0.06em',
    transition: 'all 0.2s',
  },
  genderActive: {
    background: 'rgba(56,189,248,0.1)', border: '1.5px solid rgba(56,189,248,0.5)',
    color: '#38BDF8',
  },
  error: {
    background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
    borderRadius: '10px', padding: '10px 14px',
    fontSize: '13px', color: '#FCA5A5', fontFamily: "'Barlow', sans-serif",
  },
  btn: {
    width: '100%', height: '50px',
    background: 'linear-gradient(135deg, #38BDF8 0%, #0EA5E9 100%)',
    color: '#0A0F1E', border: 'none', borderRadius: '13px',
    fontSize: '17px', fontWeight: 900, letterSpacing: '0.08em',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
    boxShadow: '0 4px 24px rgba(56,189,248,0.4)',
    fontFamily: "'Barlow Condensed', sans-serif",
  },
  spinner: {
    display: 'inline-block', width: '20px', height: '20px',
    border: '2.5px solid rgba(10,15,30,0.2)', borderTop: '2.5px solid #0A0F1E',
    borderRadius: '50%', animation: 'spin 0.65s linear infinite',
  },
  availSpinner: {
    display: 'inline-block', width: '16px', height: '16px', flexShrink: 0,
    border: '2px solid rgba(56,189,248,0.2)', borderTop: '2px solid #38BDF8',
    borderRadius: '50%', animation: 'spin 0.65s linear infinite',
  },
  availMsg: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '12px', color: '#94A3B8',
    paddingLeft: '4px',
  },
}

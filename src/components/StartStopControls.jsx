import React from 'react'

export default function StartStopControls({ tracking, onStart, onStop, onCreateZone, zoneReady, saving }) {
  if (!tracking) {
    return (
      <button onClick={onStart} style={s.startBtn}>
        <div style={s.startIconWrap}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z"/>
          </svg>
        </div>
        <span>START TRACKING</span>
      </button>
    )
  }

  return (
    <div style={s.col}>
      {/* Create zone button — only when zone is ready */}
      {zoneReady && (
        <button onClick={onCreateZone} disabled={saving} style={s.createBtn}>
          {saving ? (
            <span style={s.spinner} />
          ) : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
              <span>KRIJO ZONËN</span>
            </>
          )}
        </button>
      )}

      {/* Bottom row: recording indicator + stop */}
      <div style={s.row}>
        <div style={s.recordingWrap}>
          <div style={s.recordingDot} />
          <span style={s.recordingText}>
            {zoneReady ? 'Zona gati — shtypni butonin!' : 'Duke regjistruar...'}
          </span>
        </div>
        <button onClick={onStop} style={s.stopBtn}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="6" width="12" height="12" rx="2"/>
          </svg>
          <span>STOP</span>
        </button>
      </div>
    </div>
  )
}

const s = {
  col: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  startBtn: {
    width: '100%',
    height: '60px',
    background: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
    color: '#fff',
    border: 'none',
    borderRadius: '16px',
    fontSize: '18px',
    fontWeight: 900,
    letterSpacing: '0.1em',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    boxShadow: '0 6px 28px rgba(34,197,94,0.4)',
    animation: 'glowGreen 2.5s ease-in-out infinite',
    fontFamily: "'Barlow Condensed', sans-serif",
  },
  startIconWrap: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtn: {
    width: '100%',
    height: '56px',
    background: 'linear-gradient(135deg, #38BDF8 0%, #0EA5E9 100%)',
    color: '#0A0F1E',
    border: 'none',
    borderRadius: '14px',
    fontSize: '17px',
    fontWeight: 900,
    letterSpacing: '0.08em',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    boxShadow: '0 6px 28px rgba(56,189,248,0.45)',
    fontFamily: "'Barlow Condensed', sans-serif",
    animation: 'glow 1.5s ease-in-out infinite',
  },
  row: {
    display: 'flex',
    gap: '8px',
    alignItems: 'stretch',
  },
  recordingWrap: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '12px 14px',
    minHeight: '48px',
  },
  recordingDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: '#F97316',
    animation: 'blink 1s ease-in-out infinite',
    flexShrink: 0,
  },
  recordingText: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '13px',
    fontWeight: 700,
    color: '#64748B',
    letterSpacing: '0.04em',
  },
  stopBtn: {
    width: '72px',
    height: '48px',
    background: 'rgba(239,68,68,0.08)',
    border: '1.5px solid rgba(239,68,68,0.25)',
    color: '#EF4444',
    borderRadius: '12px',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.06em',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    fontFamily: "'Barlow Condensed', sans-serif",
    flexShrink: 0,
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
}

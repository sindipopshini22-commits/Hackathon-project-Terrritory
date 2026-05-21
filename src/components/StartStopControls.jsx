import React from 'react'

export default function StartStopControls({ tracking, onStart, onStop, zoneReady, saving }) {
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
    <div style={s.activeRow}>
      {zoneReady ? (
        <button onClick={onStop} disabled={saving} style={s.createBtn}>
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
      ) : (
        <div style={s.recordingWrap}>
          <div style={s.recordingDot} />
          <span style={s.recordingText}>Duke regjistruar...</span>
        </div>
      )}

      <button onClick={onStop} style={s.stopBtn}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="6" width="12" height="12" rx="2"/>
        </svg>
        <span>STOP</span>
      </button>
    </div>
  )
}

const s = {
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
    transition: 'transform 0.1s',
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
  activeRow: {
    display: 'flex',
    gap: '10px',
    alignItems: 'stretch',
  },
  recordingWrap: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    background: 'rgba(249,115,22,0.08)',
    border: '1px solid rgba(249,115,22,0.2)',
    borderRadius: '14px',
    padding: '14px',
    minHeight: '56px',
  },
  recordingDot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    background: '#F97316',
    animation: 'blink 1s ease-in-out infinite',
    flexShrink: 0,
  },
  recordingText: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '14px',
    fontWeight: 700,
    color: '#F97316',
    letterSpacing: '0.06em',
  },
  createBtn: {
    flex: 1,
    background: 'linear-gradient(135deg, #38BDF8 0%, #0EA5E9 100%)',
    color: '#0A0F1E',
    border: 'none',
    borderRadius: '14px',
    padding: '14px 16px',
    fontSize: '15px',
    fontWeight: 900,
    letterSpacing: '0.06em',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 6px 28px rgba(56,189,248,0.4)',
    fontFamily: "'Barlow Condensed', sans-serif",
    animation: 'glow 1.5s ease-in-out infinite',
    minHeight: '56px',
  },
  stopBtn: {
    width: '80px',
    height: '56px',
    background: 'rgba(239,68,68,0.08)',
    border: '1.5px solid rgba(239,68,68,0.3)',
    color: '#EF4444',
    borderRadius: '14px',
    fontSize: '12px',
    fontWeight: 700,
    letterSpacing: '0.06em',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    fontFamily: "'Barlow Condensed', sans-serif",
    flexShrink: 0,
    transition: 'background 0.2s',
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

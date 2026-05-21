import React, { useState } from 'react'
import { formatArea } from '../utils/geoUtils.js'

const MEDAL = ['🥇', '🥈', '🥉']

export default function MiniLeaderboard({ entries = [], currentUserId, onViewAll, onSelectPlayer }) {
  const [open, setOpen] = useState(false)
  const top10 = entries.slice(0, 10)

  return (
    <div style={s.wrap}>
      {/* Toggle button */}
      <button onClick={() => setOpen((v) => !v)} style={s.toggleBtn}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <rect x="18" y="3" width="4" height="18"/>
          <rect x="10" y="8" width="4" height="13"/>
          <rect x="2" y="13" width="4" height="8"/>
        </svg>
        <span>TOP {entries.length > 0 ? entries.length : ''}</span>
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
        >
          <path d="M6 9l6 6 6-6"/>
        </svg>
      </button>

      {/* Panel */}
      {open && (
        <div style={s.panel}>
          <div style={s.list}>
            {top10.length === 0 ? (
              <div style={s.empty}>Asnjë lojtarë ende</div>
            ) : (
              top10.map((entry, i) => {
                const isMe = entry.user_id === currentUserId
                return (
                  <div
                    key={entry.user_id}
                    onClick={() => {
                      onSelectPlayer?.(entry.user_id)
                      setOpen(false)
                    }}
                    style={{
                      ...s.row,
                      background: isMe ? 'rgba(56,189,248,0.1)' : 'transparent',
                      borderLeft: isMe ? '2px solid #38BDF8' : '2px solid transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={s.rank}>
                      {i < 3 ? MEDAL[i] : <span style={s.rankNum}>{i + 1}</span>}
                    </span>
                    <div style={{ ...s.dot, background: entry.color }} />
                    <span style={{ ...s.name, color: isMe ? '#38BDF8' : '#E2E8F0' }}>
                      {entry.username}
                    </span>
                    <span style={s.area}>{formatArea(entry.total_area)}</span>
                  </div>
                )
              })
            )}
          </div>

          {entries.length > 0 && (
            <button onClick={onViewAll} style={s.viewAllBtn}>
              <span>Shiko të gjithë</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

const s = {
  wrap: {
    position: 'absolute',
    top: '12px',
    left: '12px',
    zIndex: 500,
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    maxWidth: '200px',
  },
  toggleBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    background: 'rgba(10,15,30,0.88)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    border: '1px solid rgba(56,189,248,0.25)',
    borderRadius: '10px',
    padding: '7px 11px',
    color: '#38BDF8',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '13px',
    letterSpacing: '0.06em',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  panel: {
    background: 'rgba(10,15,30,0.92)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: '12px',
    overflow: 'hidden',
    animation: 'slideDown 0.2s ease',
  },
  list: {
    maxHeight: '280px',
    overflowY: 'auto',
    padding: '6px 0',
  },
  empty: {
    padding: '12px 14px',
    fontFamily: "'Barlow', sans-serif",
    fontSize: '12px',
    color: '#475569',
    textAlign: 'center',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    padding: '6px 12px',
    transition: 'background 0.15s',
  },
  rank: {
    width: '20px',
    textAlign: 'center',
    fontSize: '13px',
    flexShrink: 0,
  },
  rankNum: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '13px',
    color: '#475569',
  },
  dot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    flexShrink: 0,
  },
  name: {
    flex: 1,
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '13px',
    letterSpacing: '0.03em',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  area: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '11px',
    color: '#22C55E',
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  viewAllBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '9px',
    background: 'rgba(56,189,248,0.08)',
    borderTop: '1px solid rgba(255,255,255,0.05)',
    border: 'none',
    borderRadius: '0',
    color: '#38BDF8',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '12px',
    letterSpacing: '0.06em',
    cursor: 'pointer',
  },
}

import React from 'react'
import { formatArea } from '../utils/geoUtils.js'

const MEDAL_COLORS = [
  { bg: 'rgba(251,191,36,0.08)', border: 'rgba(251,191,36,0.25)', rank: '#FCD34D', label: '🥇' },
  { bg: 'rgba(148,163,184,0.08)', border: 'rgba(148,163,184,0.2)', rank: '#CBD5E1', label: '🥈' },
  { bg: 'rgba(180,83,9,0.08)', border: 'rgba(180,83,9,0.25)', rank: '#D97706', label: '🥉' },
]

export default function LeaderboardTable({ entries = [], currentUserId, onSelect }) {
  if (entries.length === 0) {
    return (
      <div style={s.empty}>
        <div style={s.emptyIconWrap}>
          <span style={s.emptyIcon}>🗺️</span>
        </div>
        <p style={s.emptyText}>Askush nuk ka krijuar zona ende.</p>
        <p style={s.emptyHint}>Bëhu i pari!</p>
      </div>
    )
  }

  const top3 = entries.slice(0, 3)
  const rest = entries.slice(3)

  return (
    <div style={s.wrap}>
      {/* Top 3 */}
      {top3.map((entry, i) => {
        const medal = MEDAL_COLORS[i]
        const isMe = entry.user_id === currentUserId
        return (
          <div key={entry.user_id} onClick={() => onSelect?.(entry.user_id)} style={{
            ...s.topRow,
            background: isMe ? 'rgba(56,189,248,0.08)' : medal.bg,
            borderColor: isMe ? 'rgba(56,189,248,0.35)' : medal.border,
            cursor: onSelect ? 'pointer' : 'default',
          }}>
            <div style={s.rankWrap}>
              <span style={{ fontSize: '22px', lineHeight: 1 }}>{medal.label}</span>
            </div>
            <div style={{ ...s.colorBar, background: entry.color }} />
            <div style={s.userInfo}>
              <div style={s.usernameRow}>
                <span style={s.username}>{entry.username}</span>
                {isMe && <span style={s.meTag}>TY</span>}
              </div>
              <span style={{ ...s.rankLabel, color: medal.rank }}>#{i + 1} • {entry.zone_count} {entry.zone_count === 1 ? 'zonë' : 'zona'}</span>
            </div>
            <div style={s.scoreWrap}>
              <span style={{ ...s.score, color: i === 0 ? '#FCD34D' : i === 1 ? '#CBD5E1' : '#D97706' }}>
                {formatArea(entry.total_area)}
              </span>
            </div>
          </div>
        )
      })}

      {/* Rest */}
      {rest.length > 0 && (
        <>
          <div style={s.separator}>
            <div style={s.sepLine} />
            <span style={s.sepText}>TJERËT</span>
            <div style={s.sepLine} />
          </div>
          {rest.map((entry, i) => {
            const isMe = entry.user_id === currentUserId
            return (
              <div key={entry.user_id} onClick={() => onSelect?.(entry.user_id)} style={{
                ...s.row,
                ...(isMe ? s.rowMe : {}),
                cursor: onSelect ? 'pointer' : 'default',
              }}>
                <span style={s.rowRank}>{i + 4}</span>
                <div style={{ ...s.rowDot, background: entry.color }} />
                <span style={s.rowName}>{entry.username}{isMe && <span style={s.meTag}> TY</span>}</span>
                <div style={s.rowScore}>
                  <span style={s.rowNum}>{formatArea(entry.total_area)}</span>
                  <span style={s.rowLabel}>{entry.zone_count} zona</span>
                </div>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}

const s = {
  wrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  topRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    border: '1px solid',
    borderRadius: '16px',
    padding: '14px 16px',
    position: 'relative',
    overflow: 'hidden',
  },
  rankWrap: {
    width: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  colorBar: {
    width: '3px',
    height: '36px',
    borderRadius: '2px',
    flexShrink: 0,
  },
  userInfo: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    minWidth: 0,
  },
  usernameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
  },
  username: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '17px',
    color: '#F1F5F9',
    letterSpacing: '0.03em',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  rankLabel: {
    fontFamily: "'Barlow', sans-serif",
    fontSize: '11px',
    fontWeight: 500,
    opacity: 0.7,
  },
  scoreWrap: {
    flexShrink: 0,
  },
  score: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 900,
    fontSize: '28px',
    lineHeight: 1,
  },
  meTag: {
    background: 'rgba(56,189,248,0.15)',
    border: '1px solid rgba(56,189,248,0.3)',
    borderRadius: '4px',
    padding: '1px 5px',
    fontSize: '9px',
    color: '#38BDF8',
    letterSpacing: '0.08em',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    flexShrink: 0,
  },
  separator: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '4px 0',
  },
  sepLine: {
    flex: 1,
    height: '1px',
    background: 'rgba(255,255,255,0.05)',
  },
  sepText: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: '10px',
    color: '#1E293B',
    letterSpacing: '0.12em',
    fontWeight: 700,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(19,28,46,0.6)',
    border: '1px solid rgba(255,255,255,0.05)',
    borderRadius: '12px',
    padding: '12px 14px',
    transition: 'border-color 0.2s',
  },
  rowMe: {
    border: '1px solid rgba(56,189,248,0.3)',
    background: 'rgba(56,189,248,0.05)',
  },
  rowRank: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '16px',
    color: '#334155',
    width: '22px',
    textAlign: 'center',
    flexShrink: 0,
  },
  rowDot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    flexShrink: 0,
  },
  rowName: {
    flex: 1,
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '16px',
    color: '#94A3B8',
    letterSpacing: '0.03em',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  rowScore: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  rowNum: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 900,
    fontSize: '20px',
    color: '#22C55E',
    lineHeight: 1,
  },
  rowLabel: {
    fontSize: '9px',
    color: '#334155',
    letterSpacing: '0.06em',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 600,
  },
  empty: {
    textAlign: 'center',
    padding: '60px 20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px',
  },
  emptyIconWrap: {
    width: '72px',
    height: '72px',
    borderRadius: '50%',
    background: 'rgba(56,189,248,0.06)',
    border: '1px solid rgba(56,189,248,0.12)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '4px',
  },
  emptyIcon: { fontSize: '32px' },
  emptyText: {
    color: '#475569',
    fontFamily: "'Barlow', sans-serif",
    fontSize: '15px',
  },
  emptyHint: {
    color: '#38BDF8',
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '18px',
    letterSpacing: '0.06em',
  },
}

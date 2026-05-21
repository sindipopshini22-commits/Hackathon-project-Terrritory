import React from 'react'

export default function UserBadge({ user }) {
  if (!user) return null
  return (
    <div style={s.badge}>
      <div style={{ ...s.avatar, background: user.color + '22', border: `1.5px solid ${user.color}55` }}>
        <div style={{ ...s.dot, background: user.color, boxShadow: `0 0 8px ${user.color}88` }} />
      </div>
      <span style={s.name}>{user.username}</span>
    </div>
  )
}

const s = {
  badge: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: '20px',
    padding: '5px 12px 5px 6px',
    flexShrink: 0,
  },
  avatar: {
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
  },
  name: {
    fontFamily: "'Barlow Condensed', sans-serif",
    fontWeight: 700,
    fontSize: '14px',
    letterSpacing: '0.05em',
    color: '#E2E8F0',
    maxWidth: '100px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
}

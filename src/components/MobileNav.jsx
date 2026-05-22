import React from 'react'

export default function MobileNav({
  isOpen,
  onClose,
  user,
  onFocusZone,
  showSocial,
  onToggleSocial,
  showChat,
  onToggleChat,
  onLogout,
}) {
  return (
    <>
      {/* Backdrop */}
      <div
        className={`mnav-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <nav className={`mnav-drawer ${isOpen ? 'open' : ''}`} aria-label="Menu">
        {/* Top bar */}
        <div className="mnav-topbar">
          <span className="mnav-title">MENU</span>
          <button className="mnav-close" onClick={onClose} title="Mbyll">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* User profile */}
        <div className="mnav-user">
          <div className="mnav-avatar" style={{ background: user?.color || '#38BDF8' }}>
            <span>{(user?.username || '?')[0].toUpperCase()}</span>
          </div>
          <div className="mnav-user-info">
            <span className="mnav-username">{user?.username || '—'}</span>
            <span className="mnav-role">Lojtar aktiv</span>
          </div>
        </div>

        <div className="mnav-divider" />

        {/* Navigation items */}
        <div className="mnav-items">
          <button
            className="mnav-item"
            onClick={() => { onFocusZone(); onClose(); }}
          >
            <span className="mnav-item-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/>
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
                <circle cx="12" cy="12" r="9" opacity="0.35"/>
              </svg>
            </span>
            <span className="mnav-item-label">Zona ime</span>
          </button>

          <button
            className={`mnav-item ${showSocial ? 'active' : ''}`}
            onClick={() => { onToggleSocial(); onClose(); }}
          >
            <span className="mnav-item-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </span>
            <span className="mnav-item-label">Social</span>
            {showSocial && <span className="mnav-item-badge" />}
          </button>

          <button
            className={`mnav-item ${showChat ? 'active' : ''}`}
            onClick={() => { onToggleChat(); onClose(); }}
          >
            <span className="mnav-item-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </span>
            <span className="mnav-item-label">Chat</span>
            {showChat && <span className="mnav-item-badge" />}
          </button>
        </div>

        {/* Footer — logout */}
        <div className="mnav-footer">
          <div className="mnav-divider" />
          <button className="mnav-item danger" onClick={onLogout}>
            <span className="mnav-item-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </span>
            <span className="mnav-item-label">Dil nga loja</span>
          </button>
        </div>
      </nav>
    </>
  )
}

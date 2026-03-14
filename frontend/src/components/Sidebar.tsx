import React from 'react'

import type { Theme } from '../hooks/useTheme'

interface SidebarProps {
  activePage: string
  onNavigate: (page: string) => void
  theme: Theme
  onToggleTheme: () => void
}

const NAV = [
  {
    label: 'Platform',
    items: [
      { key: 'dashboard', name: 'Dashboard', icon: <GridIcon /> },
      { key: 'episodes',  name: 'Episodes',  icon: <ClockIcon /> },
      { key: 'providers', name: 'Providers', icon: <ListIcon /> },
      { key: 'members',   name: 'Members',   icon: <UsersIcon /> },
    ],
  },
  {
    label: 'Analysis',
    items: [
      { key: 'savings', name: 'Savings Report', icon: <ChartIcon /> },
      { key: 'rates',   name: 'Rate Data',      icon: <DataIcon /> },
    ],
  },
]

export default function Sidebar({ activePage, onNavigate, theme, onToggleTheme }: SidebarProps) {
  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <div style={styles.logoMark}>
          Ana<span style={{ color: 'var(--accent)' }}>Care</span>
        </div>
        <div style={styles.logoSub}>Cost Intelligence</div>
      </div>

      <nav style={styles.nav}>
        {NAV.map(section => (
          <div key={section.label}>
            <div style={styles.navLabel}>{section.label}</div>
            {section.items.map(item => (
              <div
                key={item.key}
                style={{
                  ...styles.navItem,
                  ...(activePage === item.key ? styles.navItemActive : {}),
                }}
                onClick={() => onNavigate(item.key)}
              >
                <span style={styles.navIcon}>{item.icon}</span>
                {item.name}
              </div>
            ))}
          </div>
        ))}
      </nav>

      <div style={styles.kbd}>
        <span style={styles.kbdKey}>⌘K</span>
        <span style={styles.kbdLabel}>Command palette</span>
      </div>

      <div style={styles.themeRow} onClick={onToggleTheme}>
        <div style={styles.themeTrack}>
          <div style={{
            ...styles.themeThumb,
            transform: theme === 'light' ? 'translateX(0)' : 'translateX(18px)',
          }}>
            {theme === 'light' ? <SunIcon /> : <MoonIcon />}
          </div>
        </div>
        <span style={styles.themeLabel}>{theme === 'light' ? 'Light' : 'Dark'}</span>
      </div>

      <div style={styles.footer}>
        <div style={styles.userCard}>
          <div style={styles.avatar}>D</div>
          <div>
            <div style={styles.userName}>Demo User</div>
            <div style={styles.userEmail}>dev@anacare.local</div>
          </div>
        </div>
        <div style={styles.payerBadge}>
          <div style={styles.payerDot} />
          <div>
            <div style={styles.payerName}>Cigna</div>
            <div style={styles.payerType}>Demo client</div>
          </div>
        </div>
      </div>
    </aside>
  )
}

function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="1" width="6" height="6" rx="1.5"/>
      <rect x="9" y="1" width="6" height="6" rx="1.5"/>
      <rect x="1" y="9" width="6" height="6" rx="1.5"/>
      <rect x="9" y="9" width="6" height="6" rx="1.5"/>
    </svg>
  )
}
function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="8" r="6.5"/>
      <path d="M8 5v3.5L10.5 11"/>
    </svg>
  )
}
function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 4h12M2 8h8M2 12h10"/>
    </svg>
  )
}
function UsersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="6" cy="5" r="2.5"/>
      <path d="M1 14c0-3 2.5-5 5-5s5 2 5 5"/>
      <circle cx="11" cy="5" r="2"/>
      <path d="M12 9c2 0 3 1.5 3 4"/>
    </svg>
  )
}
function ChartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <polyline points="2,12 5,8 8,10 11,5 14,7"/>
    </svg>
  )
}
function DataIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M14 8A6 6 0 1 1 2 8"/><path d="M14 8h-3"/>
    </svg>
  )
}

function SunIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="var(--amber)" strokeWidth="1.5">
      <circle cx="8" cy="8" r="3.5"/>
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41"/>
    </svg>
  )
}
function MoonIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="var(--blue)" strokeWidth="1.5">
      <path d="M13.5 8.5a5.5 5.5 0 0 1-7.5-7.5 6 6 0 1 0 7.5 7.5z"/>
    </svg>
  )
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    width: 220,
    minWidth: 220,
    background: 'var(--bg2)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    position: 'sticky',
    top: 0,
  },
  logo: {
    padding: '28px 24px 20px',
    borderBottom: '1px solid var(--border)',
  },
  logoMark: {
    fontFamily: "'DM Serif Display', serif",
    fontSize: 22,
    letterSpacing: '-0.02em',
    color: 'var(--text)',
  },
  logoSub: {
    fontSize: 10,
    color: 'var(--text3)',
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  nav: {
    padding: '16px 12px',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  navLabel: {
    fontSize: 9,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    padding: '12px 10px 6px',
    fontWeight: 500,
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '9px 10px',
    borderRadius: 8,
    color: 'var(--text2)',
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 400,
    transition: 'all 0.15s',
    marginBottom: 2,
    userSelect: 'none',
  },
  navItemActive: {
    background: 'var(--accent-dim)',
    color: 'var(--accent)',
    fontWeight: 500,
  },
  navIcon: {
    width: 16,
    height: 16,
    display: 'flex',
    alignItems: 'center',
    opacity: 0.8,
    flexShrink: 0,
  },
  kbd: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '0 22px 12px',
  },
  kbdKey: {
    fontSize: 10,
    fontFamily: "'DM Mono', monospace",
    background: 'var(--bg4)',
    padding: '2px 6px',
    borderRadius: 4,
    color: 'var(--text3)',
  },
  kbdLabel: {
    fontSize: 10,
    color: 'var(--text3)',
  },
  themeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '0 22px 14px',
    cursor: 'pointer',
    userSelect: 'none' as const,
  },
  themeTrack: {
    width: 38,
    height: 20,
    borderRadius: 10,
    background: 'var(--bg4)',
    position: 'relative' as const,
    flexShrink: 0,
  },
  themeThumb: {
    position: 'absolute' as const,
    top: 2,
    left: 2,
    width: 16,
    height: 16,
    borderRadius: '50%',
    background: 'var(--bg2)',
    border: '1px solid var(--border2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'transform 0.2s ease',
  },
  themeLabel: {
    fontSize: 10,
    color: 'var(--text3)',
  },
  footer: {
    padding: 12,
    borderTop: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  userCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: '50%',
    background: 'var(--accent-dim2)',
    color: 'var(--accent)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 11,
    fontWeight: 600,
    flexShrink: 0,
  },
  userName: { fontSize: 12, fontWeight: 500 },
  userEmail: { fontSize: 10, color: 'var(--text3)' },
  payerBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: 'var(--bg3)',
    borderRadius: 8,
    padding: '10px 12px',
  },
  payerDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: 'var(--accent)',
    flexShrink: 0,
  },
  payerName: { fontSize: 12, fontWeight: 500 },
  payerType: { fontSize: 10, color: 'var(--text3)' },
}

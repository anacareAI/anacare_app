import React, { useState, useEffect, useRef, useCallback } from 'react'

interface Command {
  id: string
  label: string
  section: string
  icon?: React.ReactNode
  action: () => void
}

interface Props {
  commands: Command[]
  onClose: () => void
  open: boolean
}

export default function CommandPalette({ commands, onClose, open }: Props) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setSelected(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const filtered = commands.filter(c =>
    c.label.toLowerCase().includes(query.toLowerCase()) ||
    c.section.toLowerCase().includes(query.toLowerCase())
  )

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected(s => Math.min(s + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected(s => Math.max(s - 1, 0))
    } else if (e.key === 'Enter' && filtered[selected]) {
      filtered[selected].action()
      onClose()
    } else if (e.key === 'Escape') {
      onClose()
    }
  }, [filtered, selected, onClose])

  if (!open) return null

  const sections = Array.from(new Set(filtered.map(c => c.section)))

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={e => e.stopPropagation()}>
        <div style={styles.inputRow}>
          <SearchIcon />
          <input
            ref={inputRef}
            style={styles.input}
            placeholder="Search commands..."
            value={query}
            onChange={e => { setQuery(e.target.value); setSelected(0) }}
            onKeyDown={handleKeyDown}
          />
          <kbd style={styles.kbd}>esc</kbd>
        </div>
        <div style={styles.results}>
          {filtered.length === 0 && (
            <div style={styles.empty}>No results</div>
          )}
          {sections.map(section => (
            <div key={section}>
              <div style={styles.sectionLabel}>{section}</div>
              {filtered.filter(c => c.section === section).map(cmd => {
                const idx = filtered.indexOf(cmd)
                return (
                  <div
                    key={cmd.id}
                    style={{
                      ...styles.item,
                      ...(idx === selected ? styles.itemActive : {}),
                    }}
                    onMouseEnter={() => setSelected(idx)}
                    onClick={() => { cmd.action(); onClose() }}
                  >
                    {cmd.icon && <span style={styles.itemIcon}>{cmd.icon}</span>}
                    <span>{cmd.label}</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="var(--text3)" strokeWidth="1.5">
      <circle cx="7" cy="7" r="5" />
      <path d="M11 11l3.5 3.5" />
    </svg>
  )
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.6)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingTop: '15vh',
    zIndex: 9998,
  },
  modal: {
    background: 'var(--bg2)',
    border: '1px solid var(--border2)',
    borderRadius: 14,
    width: 520,
    maxHeight: 420,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
  },
  inputRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 16px',
    borderBottom: '1px solid var(--border)',
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'var(--text)',
    fontSize: 14,
    fontFamily: 'Outfit, sans-serif',
  },
  kbd: {
    fontSize: 10,
    color: 'var(--text3)',
    background: 'var(--bg4)',
    padding: '2px 6px',
    borderRadius: 4,
    fontFamily: "'DM Mono', monospace",
  },
  results: {
    overflowY: 'auto',
    flex: 1,
    padding: '8px 0',
  },
  empty: {
    padding: '24px 16px',
    textAlign: 'center',
    color: 'var(--text3)',
    fontSize: 13,
  },
  sectionLabel: {
    fontSize: 9,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    padding: '10px 16px 4px',
    fontWeight: 500,
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 16px',
    fontSize: 13,
    color: 'var(--text2)',
    cursor: 'pointer',
    transition: 'all 0.1s',
  },
  itemActive: {
    background: 'var(--accent-dim)',
    color: 'var(--accent)',
  },
  itemIcon: {
    width: 16,
    height: 16,
    display: 'flex',
    alignItems: 'center',
    opacity: 0.7,
  },
}

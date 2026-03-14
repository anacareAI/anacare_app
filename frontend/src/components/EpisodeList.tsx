import React from 'react'
import type { EpisodeDef } from '../lib/types'
import type { CompareResponse } from '../lib/types'
import { fmt } from '../lib/format'

interface Props {
  episodes: EpisodeDef[]
  results: Record<string, CompareResponse>
  activeKey: string
  onSelect: (key: string) => void
}

export default function EpisodeList({ episodes, results, activeKey, onSelect }: Props) {
  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.title}>All Episodes</span>
      </div>
      <div style={styles.body}>
        {episodes.map(ep => {
          const res = results[ep.key]
          const savings = res ? fmt(res.results[0]?.savings_vs_highest ?? 0) : '—'
          const isActive = ep.key === activeKey
          return (
            <div
              key={ep.key}
              onClick={() => onSelect(ep.key)}
              style={{
                ...styles.item,
                ...(isActive ? styles.itemActive : {}),
              }}
            >
              <div style={styles.itemInfo}>
                <div style={{ ...styles.itemName, ...(isActive ? styles.itemNameActive : {}) }}>
                  {ep.name}
                </div>
                <div style={{ ...styles.itemCodes, ...(isActive ? styles.itemCodesActive : {}) }}>
                  {ep.cpt_codes.join(' · ')}
                </div>
              </div>
              <div style={styles.itemSavings}>{savings}</div>
            </div>
          )
        })}
        {episodes.length === 0 && (
          <div style={styles.empty}>Loading episodes...</div>
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    background: 'var(--bg2)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    overflow: 'hidden',
  },
  header: {
    padding: '16px 20px',
    borderBottom: '1px solid var(--border)',
  },
  title: {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: 'var(--text2)',
  },
  body: { padding: 16, display: 'flex', flexDirection: 'column', gap: 8 },
  item: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 14px',
    background: 'var(--bg3)',
    borderRadius: 8,
    border: '1px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  itemActive: {
    borderColor: 'var(--accent)',
    background: 'var(--accent-dim)',
  },
  itemInfo: { display: 'flex', flexDirection: 'column', gap: 2 },
  itemName: { fontSize: 13, fontWeight: 500, color: 'var(--text)' },
  itemNameActive: { color: 'var(--accent)' },
  itemCodes: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    color: 'var(--text3)',
  },
  itemCodesActive: { color: 'var(--accent2)' },
  itemSavings: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--accent)',
  },
  empty: { color: 'var(--text3)', fontSize: 13, padding: '8px 0' },
}

import React from 'react'
import type { CompareResponse } from '../lib/types'
import { fmt } from '../lib/format'

interface Props {
  result: CompareResponse | undefined
}

export default function EpisodeSummary({ result }: Props) {
  const rec = result?.results[0]

  const stats = [
    { label: 'Total negotiated', value: rec ? fmt(rec.total_negotiated_rate) : '—', green: false },
    { label: 'Insurer (best)',   value: rec ? fmt(rec.total_insurer_responsibility) : '—', green: true },
    { label: 'Patient (best)',   value: rec ? fmt(rec.total_patient_responsibility) : '—', green: false },
    { label: 'Max savings',      value: rec ? fmt(rec.savings_vs_highest) : '—', green: true },
  ]

  return (
    <div style={styles.panel}>
      <div style={styles.header}><span style={styles.title}>Episode Summary</span></div>
      <div style={styles.body}>
        <div style={styles.grid}>
          {stats.map(s => (
            <div key={s.label} style={styles.stat}>
              <div style={styles.statLabel}>{s.label}</div>
              <div style={{ ...styles.statVal, color: s.green ? 'var(--accent)' : 'var(--text)' }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>
        {rec && (
          <div style={styles.recRow}>
            <span style={styles.recDot} />
            <span style={styles.recText}>
              Recommended: <strong style={{ color: 'var(--text)' }}>{rec.hospital_name}</strong>
            </span>
          </div>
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
  body: { padding: 20 },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
    marginBottom: 16,
  },
  stat: {
    background: 'var(--bg3)',
    borderRadius: 8,
    padding: '14px 16px',
    border: '1px solid var(--border)',
  },
  statLabel: {
    fontSize: 9,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    marginBottom: 6,
    fontWeight: 500,
  },
  statVal: {
    fontSize: 20,
    fontWeight: 300,
    letterSpacing: '-0.03em',
    fontFamily: "'DM Mono', monospace",
  },
  recRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 14px',
    background: 'var(--accent-dim)',
    borderRadius: 8,
  },
  recDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    background: 'var(--accent)',
    flexShrink: 0,
    display: 'block',
  },
  recText: { fontSize: 12, color: 'var(--text2)' },
}

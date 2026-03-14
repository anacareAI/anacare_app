import React, { useState } from 'react'
import type { ProviderResult } from '../lib/types'
import { fmt } from '../lib/format'

interface Props {
  results: ProviderResult[]
  episodeName: string
}

export default function ProviderTable({ results, episodeName }: Props) {
  const [openDrawer, setOpenDrawer] = useState<string | null>(null)

  if (!results.length) {
    return (
      <div style={styles.panel}>
        <div style={styles.header}>
          <span style={styles.title}>Provider Comparison</span>
        </div>
        <div style={styles.empty}>Select an episode and click Run analysis</div>
      </div>
    )
  }

  const maxIns = results[results.length - 1].total_insurer_responsibility

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.title}>{episodeName} — Provider Comparison</span>
        <span style={styles.hint}>click row for line items</span>
      </div>
      <table style={styles.table}>
        <thead>
          <tr>
            <th style={{ ...styles.th, width: 36 }}></th>
            <th style={styles.th}>Provider</th>
            <th style={{ ...styles.th, textAlign: 'right' }}>Negotiated</th>
            <th style={{ ...styles.th, textAlign: 'right' }}>Insurer pays</th>
            <th style={{ ...styles.th, textAlign: 'right', minWidth: 120 }}>Cost bar</th>
            <th style={{ ...styles.th, textAlign: 'right' }}>Patient pays</th>
            <th style={{ ...styles.th, textAlign: 'right' }}>Savings</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r, i) => {
            const isFirst = i === 0
            const pct = maxIns > 0 ? Math.round((r.total_insurer_responsibility / maxIns) * 100) : 100
            const barColor = pct < 80 ? 'var(--accent)' : pct < 95 ? 'var(--amber)' : 'var(--red)'
            const isOpen = openDrawer === r.hospital_id

            return (
              <React.Fragment key={r.hospital_id}>
                <tr
                  onClick={() => setOpenDrawer(isOpen ? null : r.hospital_id)}
                  style={{
                    ...styles.row,
                    background: isFirst ? 'var(--accent-dim)' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <td style={styles.td}>
                    <span style={{
                      ...styles.rankBadge,
                      background: isFirst ? 'var(--accent-dim2)' : 'var(--bg4)',
                      color: isFirst ? 'var(--accent)' : 'var(--text3)',
                    }}>
                      {i + 1}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <span style={{ fontWeight: 500 }}>{r.hospital_name}</span>
                    {isFirst && <span style={styles.recBadge}>recommended</span>}
                  </td>
                  <td style={{ ...styles.td, ...styles.mono, textAlign: 'right' }}>
                    {fmt(r.total_negotiated_rate)}
                  </td>
                  <td style={{ ...styles.td, ...styles.mono, textAlign: 'right' }}>
                    {fmt(r.total_insurer_responsibility)}
                  </td>
                  <td style={{ ...styles.td, textAlign: 'right' }}>
                    <div style={styles.barBg}>
                      <div style={{ ...styles.barFill, width: `${pct}%`, background: barColor }} />
                    </div>
                  </td>
                  <td style={{ ...styles.td, ...styles.mono, textAlign: 'right' }}>
                    {fmt(r.total_patient_responsibility)}
                  </td>
                  <td style={{ ...styles.td, textAlign: 'right' }}>
                    {r.savings_vs_highest > 0 ? (
                      <span style={styles.savingsPill}>{fmt(r.savings_vs_highest)}</span>
                    ) : (
                      <span style={{ color: 'var(--text3)' }}>—</span>
                    )}
                  </td>
                </tr>

                {/* Line items drawer */}
                {isOpen && (
                  <tr style={{ background: 'var(--bg3)' }}>
                    <td colSpan={7} style={{ padding: '0 16px 16px 52px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
                        <thead>
                          <tr>
                            {['CPT', 'Description', 'Negotiated', 'Deductible', 'Coinsurance', 'Patient', 'Insurer'].map(h => (
                              <th key={h} style={styles.lineTh}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {r.line_items.map(li => (
                            <tr key={li.cpt_code}>
                              <td style={{ ...styles.lineTd, color: 'var(--accent)', fontFamily: "'DM Mono', monospace" }}>
                                {li.cpt_code}
                              </td>
                              <td style={styles.lineTd}>{li.description}</td>
                              <td style={{ ...styles.lineTd, ...styles.mono }}>{fmt(li.negotiated_rate)}</td>
                              <td style={{ ...styles.lineTd, ...styles.mono }}>{fmt(li.deductible_applied)}</td>
                              <td style={{ ...styles.lineTd, ...styles.mono }}>{fmt(li.coinsurance_owed)}</td>
                              <td style={{ ...styles.lineTd, ...styles.mono }}>{fmt(li.patient_responsibility)}</td>
                              <td style={{ ...styles.lineTd, ...styles.mono }}>{fmt(li.insurer_responsibility)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            )
          })}
        </tbody>
      </table>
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
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: 'var(--text2)',
  },
  hint: { fontSize: 11, color: 'var(--text3)' },
  empty: { padding: 32, textAlign: 'center', color: 'var(--text3)', fontSize: 13 },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    fontSize: 9,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    fontWeight: 500,
    padding: '0 16px 12px',
    textAlign: 'left',
    borderBottom: '1px solid var(--border)',
  },
  td: {
    padding: '14px 16px',
    borderBottom: '1px solid var(--border)',
    fontSize: 13,
    color: 'var(--text)',
  },
  row: { transition: 'background 0.1s' },
  mono: { fontFamily: "'DM Mono', monospace", fontSize: 12 },
  rankBadge: {
    width: 22, height: 22,
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 11,
    fontWeight: 600,
    fontFamily: "'DM Mono', monospace",
  },
  recBadge: {
    display: 'inline-block',
    fontSize: 9,
    fontWeight: 600,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    background: 'var(--accent-dim2)',
    color: 'var(--accent)',
    borderRadius: 4,
    padding: '2px 7px',
    marginLeft: 8,
  },
  barBg: {
    background: 'var(--bg4)',
    borderRadius: 2,
    height: 4,
    marginTop: 4,
    overflow: 'hidden',
    minWidth: 100,
  },
  barFill: { height: 4, borderRadius: 2, transition: 'width 0.6s cubic-bezier(0.4,0,0.2,1)' },
  savingsPill: {
    display: 'inline-block',
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    padding: '3px 9px',
    borderRadius: 10,
    background: 'var(--accent-dim)',
    color: 'var(--accent)',
  },
  lineTh: {
    fontSize: 9,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    padding: '4px 8px',
    textAlign: 'right' as const,
    fontWeight: 400,
    borderBottom: '1px solid var(--border)',
  },
  lineTd: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: 'var(--text2)',
    padding: '5px 8px',
    textAlign: 'right' as const,
    borderTop: '1px solid var(--border)',
  },
}

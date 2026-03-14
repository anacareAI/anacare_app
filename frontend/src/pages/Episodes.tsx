import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { fmt } from '../lib/format'
import type { EpisodeDef, CompareResponse } from '../lib/types'
import { useToast } from '../components/Toasts'

export default function Episodes() {
  const [episodes, setEpisodes] = useState<EpisodeDef[]>([])
  const [results, setResults] = useState<Record<string, CompareResponse>>({})
  const [expanded, setExpanded] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    api.episodes().then(setEpisodes).catch(() => toast('Failed to load episodes', 'error'))
  }, [])

  const runOne = async (key: string) => {
    setLoading(key)
    try {
      const res = await api.compare({ episode_key: key, deductible_remaining: 500, coinsurance_rate: 0.20 })
      setResults(prev => ({ ...prev, [key]: res }))
      toast(`Analysis complete: ${res.episode_name}`, 'success')
    } catch {
      toast('Analysis failed', 'error')
    }
    setLoading(null)
  }

  const filtered = episodes.filter(e =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.cpt_codes.some(c => c.includes(search))
  )

  return (
    <div style={styles.root}>
      <div style={styles.topbar}>
        <div>
          <div style={styles.title}>Episode Definitions</div>
          <div style={styles.sub}>{episodes.length} standard surgical episodes</div>
        </div>
        <input
          style={styles.search}
          placeholder="Search episodes or CPT..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div style={styles.grid}>
        {filtered.map((ep, i) => {
          const res = results[ep.key]
          const best = res?.results[0]
          const isExpanded = expanded === ep.key
          return (
            <div
              key={ep.key}
              style={{ ...styles.card, animationDelay: `${i * 50}ms` }}
              className="anim"
            >
              <div style={styles.cardHeader}>
                <div style={{ flex: 1 }}>
                  <div style={styles.cardTitle}>{ep.name}</div>
                  <div style={styles.cardCodes}>
                    {ep.cpt_codes.map(c => (
                      <span key={c} style={styles.cptTag}>{c}</span>
                    ))}
                  </div>
                </div>
                <div style={styles.cardActions}>
                  <button
                    style={styles.analyzeBtn}
                    onClick={() => runOne(ep.key)}
                    disabled={loading === ep.key}
                  >
                    {loading === ep.key ? 'Running...' : 'Analyze'}
                  </button>
                </div>
              </div>

              {best && (
                <div style={styles.resultsPreview}>
                  <div style={styles.resultMetric}>
                    <div style={styles.metricLabel}>Recommended</div>
                    <div style={styles.metricVal}>{best.hospital_name}</div>
                  </div>
                  <div style={styles.resultMetric}>
                    <div style={styles.metricLabel}>Insurer cost</div>
                    <div style={styles.metricVal}>{fmt(best.total_insurer_responsibility)}</div>
                  </div>
                  <div style={styles.resultMetric}>
                    <div style={styles.metricLabel}>Max savings</div>
                    <div style={{ ...styles.metricVal, color: 'var(--accent)' }}>
                      {fmt(best.savings_vs_highest)}
                    </div>
                  </div>
                  <button
                    style={styles.expandBtn}
                    onClick={() => setExpanded(isExpanded ? null : ep.key)}
                  >
                    {isExpanded ? 'Collapse' : 'Details'}
                  </button>
                </div>
              )}

              {isExpanded && res && (
                <div style={styles.detail}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Rank</th>
                        <th style={styles.th}>Provider</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Negotiated</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Insurer</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Patient</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Savings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {res.results.map((r, idx) => (
                        <tr key={r.hospital_id}>
                          <td style={styles.td}>{idx + 1}</td>
                          <td style={styles.td}>{r.hospital_name}</td>
                          <td style={{ ...styles.td, textAlign: 'right' }}>{fmt(r.total_negotiated_rate)}</td>
                          <td style={{ ...styles.td, textAlign: 'right' }}>{fmt(r.total_insurer_responsibility)}</td>
                          <td style={{ ...styles.td, textAlign: 'right' }}>{fmt(r.total_patient_responsibility)}</td>
                          <td style={{ ...styles.td, textAlign: 'right', color: 'var(--accent)' }}>{fmt(r.savings_vs_highest)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  topbar: { padding: '20px 32px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 },
  title: { fontSize: 18, fontWeight: 500, letterSpacing: '-0.02em' },
  sub: { fontSize: 12, color: 'var(--text3)', marginTop: 1 },
  search: { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 20, padding: '8px 16px', color: 'var(--text)', fontFamily: 'Outfit, sans-serif', fontSize: 12, outline: 'none', width: 240 },
  grid: { padding: 32, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 16 },
  card: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' },
  cardHeader: { padding: '20px 24px', display: 'flex', alignItems: 'flex-start', gap: 16 },
  cardTitle: { fontSize: 15, fontWeight: 500 },
  cardCodes: { display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' as const },
  cptTag: { fontSize: 10, fontFamily: "'DM Mono', monospace", background: 'var(--bg4)', padding: '3px 8px', borderRadius: 4, color: 'var(--text2)' },
  cardActions: { display: 'flex', gap: 8, flexShrink: 0 },
  analyzeBtn: { background: 'var(--accent-dim2)', color: 'var(--accent)', border: 'none', borderRadius: 16, padding: '6px 16px', fontFamily: 'Outfit', fontSize: 11, fontWeight: 600, cursor: 'pointer' },
  resultsPreview: { padding: '0 24px 20px', display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' as const },
  resultMetric: { },
  metricLabel: { fontSize: 9, letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: 'var(--text3)', marginBottom: 2 },
  metricVal: { fontSize: 13, fontWeight: 500 },
  expandBtn: { marginLeft: 'auto', background: 'var(--bg4)', color: 'var(--text2)', border: 'none', borderRadius: 16, padding: '5px 14px', fontSize: 11, cursor: 'pointer', fontFamily: 'Outfit' },
  detail: { borderTop: '1px solid var(--border)', padding: 20, overflowX: 'auto' as const },
  table: { width: '100%', borderCollapse: 'collapse' as const, fontSize: 12 },
  th: { textAlign: 'left' as const, padding: '8px 12px', color: 'var(--text3)', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' as const, borderBottom: '1px solid var(--border)' },
  td: { padding: '10px 12px', borderBottom: '1px solid var(--border)' },
}

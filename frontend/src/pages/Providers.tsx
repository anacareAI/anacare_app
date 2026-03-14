import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { fmt } from '../lib/format'
import type { Hospital, CompareResponse, EpisodeDef } from '../lib/types'

type SortKey = 'hospital_name' | 'state' | 'avg_negotiated_rate' | 'cpt_count'

export default function Providers() {
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [episodes, setEpisodes] = useState<EpisodeDef[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)
  const [expandedData, setExpandedData] = useState<Record<string, CompareResponse[]>>({})
  const [sortKey, setSortKey] = useState<SortKey>('hospital_name')
  const [sortAsc, setSortAsc] = useState(true)

  useEffect(() => {
    api.hospitals().then(setHospitals).catch(() => {})
    api.episodes().then(setEpisodes).catch(() => {})
  }, [])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc)
    else { setSortKey(key); setSortAsc(true) }
  }

  const sorted = [...hospitals].sort((a, b) => {
    const av = a[sortKey] as any, bv = b[sortKey] as any
    const cmp = typeof av === 'string' ? av.localeCompare(bv) : av - bv
    return sortAsc ? cmp : -cmp
  })

  const handleExpand = async (hid: string) => {
    if (expanded === hid) { setExpanded(null); return }
    setExpanded(hid)
    if (!expandedData[hid]) {
      const results = await Promise.all(
        episodes.map(ep =>
          api.compare({ episode_key: ep.key, deductible_remaining: 500, coinsurance_rate: 0.20 })
        )
      )
      setExpandedData(prev => ({ ...prev, [hid]: results }))
    }
  }

  return (
    <div style={styles.root}>
      <div style={styles.topbar}>
        <div>
          <div style={styles.title}>Provider Directory</div>
          <div style={styles.sub}>{hospitals.length} facilities in network</div>
        </div>
      </div>

      <div style={styles.content}>
        <table style={styles.table}>
          <thead>
            <tr>
              {(
                [
                  ['hospital_name', 'Provider'],
                  ['state', 'State'],
                  ['cpt_count', 'CPT Coverage'],
                  ['avg_negotiated_rate', 'Avg Rate'],
                ] as [SortKey, string][]
              ).map(([key, label]) => (
                <th
                  key={key}
                  style={{ ...styles.th, cursor: 'pointer' }}
                  onClick={() => handleSort(key)}
                >
                  {label} {sortKey === key ? (sortAsc ? '↑' : '↓') : ''}
                </th>
              ))}
              <th style={styles.th}>Tier</th>
              <th style={styles.th}></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((h, i) => (
              <React.Fragment key={h.hospital_id}>
                <tr style={{ animation: `fadeUp 0.3s ease ${i * 40}ms both` }}>
                  <td style={styles.td}>
                    <div style={{ fontWeight: 500 }}>{h.hospital_name}</div>
                  </td>
                  <td style={styles.td}>
                    <span style={styles.stateBadge}>{h.state}</span>
                  </td>
                  <td style={styles.td}>{h.cpt_count} codes</td>
                  <td style={styles.td}>{fmt(h.avg_negotiated_rate)}</td>
                  <td style={styles.td}>
                    <span style={{
                      ...styles.tierBadge,
                      background: h.avg_negotiated_rate < 1500 ? 'rgba(0,229,160,0.1)' : h.avg_negotiated_rate < 2000 ? 'rgba(245,166,35,0.1)' : 'rgba(255,77,106,0.1)',
                      color: h.avg_negotiated_rate < 1500 ? 'var(--accent)' : h.avg_negotiated_rate < 2000 ? 'var(--amber)' : 'var(--red)',
                    }}>
                      {h.avg_negotiated_rate < 1500 ? 'Low Cost' : h.avg_negotiated_rate < 2000 ? 'Mid-Range' : 'Premium'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <button style={styles.detailBtn} onClick={() => handleExpand(h.hospital_id)}>
                      {expanded === h.hospital_id ? 'Hide' : 'Rates'}
                    </button>
                  </td>
                </tr>
                {expanded === h.hospital_id && expandedData[h.hospital_id] && (
                  <tr>
                    <td colSpan={6} style={styles.expandCell}>
                      <div style={styles.expandGrid}>
                        {expandedData[h.hospital_id].map(res => {
                          const pr = res.results.find(r => r.hospital_id === h.hospital_id)
                          if (!pr) return null
                          return (
                            <div key={res.episode_key} style={styles.expandCard}>
                              <div style={styles.expandEpName}>{res.episode_name}</div>
                              <div style={styles.expandRow}>
                                <span style={styles.expandLabel}>Negotiated</span>
                                <span>{fmt(pr.total_negotiated_rate)}</span>
                              </div>
                              <div style={styles.expandRow}>
                                <span style={styles.expandLabel}>Insurer</span>
                                <span>{fmt(pr.total_insurer_responsibility)}</span>
                              </div>
                              <div style={styles.expandRow}>
                                <span style={styles.expandLabel}>Patient</span>
                                <span>{fmt(pr.total_patient_responsibility)}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  topbar: { padding: '20px 32px', borderBottom: '1px solid var(--border)', flexShrink: 0 },
  title: { fontSize: 18, fontWeight: 500, letterSpacing: '-0.02em' },
  sub: { fontSize: 12, color: 'var(--text3)', marginTop: 1 },
  content: { padding: 32, overflowY: 'auto', flex: 1 },
  table: { width: '100%', borderCollapse: 'collapse' as const },
  th: { textAlign: 'left' as const, padding: '10px 14px', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' as const, color: 'var(--text3)', borderBottom: '1px solid var(--border)' },
  td: { padding: '12px 14px', borderBottom: '1px solid var(--border)', fontSize: 13 },
  stateBadge: { background: 'var(--bg4)', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontFamily: "'DM Mono', monospace" },
  tierBadge: { padding: '3px 10px', borderRadius: 12, fontSize: 10, fontWeight: 600 },
  detailBtn: { background: 'var(--bg4)', color: 'var(--text2)', border: 'none', borderRadius: 12, padding: '4px 12px', fontSize: 11, cursor: 'pointer', fontFamily: 'Outfit' },
  expandCell: { padding: '16px 14px', background: 'var(--bg3)' },
  expandGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 },
  expandCard: { background: 'var(--bg2)', borderRadius: 8, padding: 14, border: '1px solid var(--border)' },
  expandEpName: { fontSize: 12, fontWeight: 500, marginBottom: 8 },
  expandRow: { display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0' },
  expandLabel: { color: 'var(--text3)', fontSize: 11 },
}

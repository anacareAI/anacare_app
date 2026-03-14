import React, { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { api } from '../lib/api'
import { fmt } from '../lib/format'
import type { RateRow, CptCode } from '../lib/types'

export default function RateData() {
  const [rows, setRows] = useState<RateRow[]>([])
  const [cptCodes, setCptCodes] = useState<CptCode[]>([])
  const [filterCpt, setFilterCpt] = useState('')
  const [filterState, setFilterState] = useState('')
  const [filterHospital, setFilterHospital] = useState('')

  useEffect(() => {
    api.rates().then(setRows).catch(() => {})
    api.cptCodes().then(setCptCodes).catch(() => {})
  }, [])

  const filtered = rows.filter(r => {
    if (filterCpt && r.cpt_code !== filterCpt) return false
    if (filterState && r.state !== filterState) return false
    if (filterHospital && !r.hospital_name.toLowerCase().includes(filterHospital.toLowerCase())) return false
    return true
  })

  const cptGroups = cptCodes.map(c => {
    const matching = rows.filter(r => r.cpt_code === c.code)
    const rates = matching.map(r => r.negotiated_rate)
    return {
      code: c.code,
      description: c.description.slice(0, 25),
      min: Math.min(...rates, 0),
      max: Math.max(...rates, 0),
      avg: rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : 0,
      count: matching.length,
    }
  }).filter(g => g.count > 0)

  const states = Array.from(new Set(rows.map(r => r.state))).sort()

  return (
    <div style={styles.root}>
      <div style={styles.topbar}>
        <div>
          <div style={styles.title}>Rate Data Explorer</div>
          <div style={styles.sub}>{rows.length} rate records across {cptGroups.length} CPT codes</div>
        </div>
      </div>

      <div style={styles.content}>
        <div style={styles.filters}>
          <select
            style={styles.select}
            value={filterCpt}
            onChange={e => setFilterCpt(e.target.value)}
          >
            <option value="">All CPT codes</option>
            {cptCodes.map(c => (
              <option key={c.code} value={c.code}>{c.code} — {c.description}</option>
            ))}
          </select>
          <select
            style={styles.select}
            value={filterState}
            onChange={e => setFilterState(e.target.value)}
          >
            <option value="">All states</option>
            {states.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <input
            style={styles.searchInput}
            placeholder="Filter by hospital..."
            value={filterHospital}
            onChange={e => setFilterHospital(e.target.value)}
          />
          <div style={styles.badge}>{filtered.length} records</div>
        </div>

        <div style={styles.twoCol}>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>CPT</th>
                  <th style={styles.th}>Description</th>
                  <th style={styles.th}>Hospital</th>
                  <th style={styles.th}>State</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Rate</th>
                  <th style={styles.th}>Quality</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => {
                  const cptGroup = cptGroups.find(g => g.code === r.cpt_code)
                  const isAboveAvg = cptGroup && r.negotiated_rate > cptGroup.avg
                  return (
                    <tr key={`${r.hospital_id}-${r.cpt_code}`} style={{ animation: `fadeUp 0.2s ease ${Math.min(i, 15) * 20}ms both` }}>
                      <td style={styles.td}>
                        <span style={styles.cptMono}>{r.cpt_code}</span>
                      </td>
                      <td style={styles.td}>{r.description}</td>
                      <td style={styles.td}>{r.hospital_name}</td>
                      <td style={styles.td}><span style={styles.stateBadge}>{r.state}</span></td>
                      <td style={{ ...styles.td, textAlign: 'right', fontFamily: "'DM Mono', monospace" }}>{fmt(r.negotiated_rate)}</td>
                      <td style={styles.td}>
                        <span style={{
                          ...styles.qualityBadge,
                          background: isAboveAvg ? 'rgba(255,77,106,0.1)' : 'rgba(0,229,160,0.1)',
                          color: isAboveAvg ? 'var(--red)' : 'var(--accent)',
                        }}>
                          {isAboveAvg ? 'Above avg' : 'Below avg'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div style={styles.sidebar}>
            <div style={styles.chartCard}>
              <div style={styles.chartTitle}>Average Rate by CPT</div>
              <ResponsiveContainer width="100%" height={cptGroups.length * 36 + 20}>
                <BarChart data={cptGroups} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <XAxis type="number" tickFormatter={v => `$${v}`} tick={{ fill: '#555d6b', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="code" tick={{ fill: '#8a919e', fontSize: 10, fontFamily: 'DM Mono, monospace' }} axisLine={false} tickLine={false} width={50} />
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ background: '#181c22', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="avg" radius={[0, 4, 4, 0]} barSize={14}>
                    {cptGroups.map((_, i) => (
                      <Cell key={i} fill={i % 2 === 0 ? 'var(--accent)' : 'var(--blue)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={styles.statsCard}>
              <div style={styles.chartTitle}>Rate Ranges</div>
              {cptGroups.map(g => (
                <div key={g.code} style={styles.statRow}>
                  <span style={styles.cptMono}>{g.code}</span>
                  <span style={styles.statRange}>
                    {fmt(g.min)} — {fmt(g.max)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  topbar: { padding: '20px 32px', borderBottom: '1px solid var(--border)', flexShrink: 0 },
  title: { fontSize: 18, fontWeight: 500, letterSpacing: '-0.02em' },
  sub: { fontSize: 12, color: 'var(--text3)', marginTop: 1 },
  content: { padding: 32, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 20 },
  filters: { display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' as const },
  select: {},
  searchInput: { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 20, padding: '6px 14px', color: 'var(--text)', fontFamily: 'Outfit', fontSize: 12, outline: 'none', width: 180 },
  badge: { background: 'var(--bg4)', padding: '4px 12px', borderRadius: 12, fontSize: 11, color: 'var(--text2)' },
  twoCol: { display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20, alignItems: 'start' },
  tableWrap: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'auto', maxHeight: 600 },
  table: { width: '100%', borderCollapse: 'collapse' as const },
  th: { textAlign: 'left' as const, padding: '10px 14px', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' as const, color: 'var(--text3)', borderBottom: '1px solid var(--border)', position: 'sticky' as const, top: 0, background: 'var(--bg2)', zIndex: 1 },
  td: { padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: 12 },
  cptMono: { fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--blue)' },
  stateBadge: { background: 'var(--bg4)', padding: '2px 8px', borderRadius: 4, fontSize: 10, fontFamily: "'DM Mono', monospace" },
  qualityBadge: { padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 600 },
  sidebar: { display: 'flex', flexDirection: 'column', gap: 16 },
  chartCard: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 },
  chartTitle: { fontSize: 11, fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase' as const, color: 'var(--text2)', marginBottom: 12 },
  statsCard: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 },
  statRow: { display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)' },
  statRange: { fontSize: 11, color: 'var(--text2)', fontFamily: "'DM Mono', monospace" },
}

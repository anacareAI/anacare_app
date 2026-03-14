import React, { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts'
import { api } from '../lib/api'
import { fmt } from '../lib/format'
import type { EpisodeDef, CompareResponse } from '../lib/types'
import { useToast } from '../components/Toasts'

export default function SavingsReport() {
  const [episodes, setEpisodes] = useState<EpisodeDef[]>([])
  const [results, setResults] = useState<Record<string, CompareResponse>>({})
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    api.episodes().then(async (eps) => {
      setEpisodes(eps)
      setLoading(true)
      try {
        const all = await Promise.all(eps.map(ep =>
          api.compare({ episode_key: ep.key, deductible_remaining: 500, coinsurance_rate: 0.20 })
        ))
        const map: Record<string, CompareResponse> = {}
        all.forEach(r => { map[r.episode_key] = r })
        setResults(map)
      } catch { toast('Failed to load data', 'error') }
      setLoading(false)
    })
  }, [])

  const barData = episodes.map(ep => {
    const r = results[ep.key]
    const best = r?.results[0]
    return {
      name: ep.name.replace(/^Total /, '').slice(0, 18),
      savings: best?.savings_vs_highest ?? 0,
      insurer: best?.total_insurer_responsibility ?? 0,
      patient: best?.total_patient_responsibility ?? 0,
    }
  })

  const totalSavings = barData.reduce((s, d) => s + d.savings, 0)
  const totalInsurer = barData.reduce((s, d) => s + d.insurer, 0)
  const totalPatient = barData.reduce((s, d) => s + d.patient, 0)

  const pieData = [
    { name: 'Insurer', value: totalInsurer, color: 'var(--blue)' },
    { name: 'Patient', value: totalPatient, color: 'var(--amber)' },
    { name: 'Savings', value: totalSavings, color: 'var(--accent)' },
  ]

  const handleExport = (key: string) => {
    api.export.csv(key)
    toast('Downloading CSV...', 'info')
  }

  return (
    <div style={styles.root}>
      <div style={styles.topbar}>
        <div>
          <div style={styles.title}>Savings Report</div>
          <div style={styles.sub}>{loading ? 'Analyzing...' : `${episodes.length} episodes analyzed`}</div>
        </div>
      </div>

      <div style={styles.content}>
        <div style={styles.metricsRow}>
          <div style={styles.metricCard} className="anim">
            <div style={styles.metricLabel}>Total Savings Opportunity</div>
            <div style={{ ...styles.metricVal, color: 'var(--accent)' }}>{fmt(totalSavings)}</div>
            <div style={styles.metricSub}>vs most expensive providers</div>
          </div>
          <div style={{ ...styles.metricCard, animationDelay: '60ms' }} className="anim">
            <div style={styles.metricLabel}>Total Insurer Cost</div>
            <div style={styles.metricVal}>{fmt(totalInsurer)}</div>
            <div style={styles.metricSub}>recommended providers</div>
          </div>
          <div style={{ ...styles.metricCard, animationDelay: '120ms' }} className="anim">
            <div style={styles.metricLabel}>Total Patient Cost</div>
            <div style={styles.metricVal}>{fmt(totalPatient)}</div>
            <div style={styles.metricSub}>$500 deductible · 20% coins.</div>
          </div>
        </div>

        <div style={styles.twoCol}>
          <div style={styles.chartCard} className="anim">
            <div style={styles.chartTitle}>Savings by Episode</div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={barData} layout="vertical" margin={{ left: 0, right: 16 }}>
                <XAxis type="number" tickFormatter={v => `$${(v / 1000).toFixed(1)}k`} tick={{ fill: '#555d6b', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#8a919e', fontSize: 11 }} axisLine={false} tickLine={false} width={130} />
                <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ background: '#181c22', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="savings" radius={[0, 4, 4, 0]} barSize={20}>
                  {barData.map((_, i) => (
                    <Cell key={i} fill="var(--accent)" opacity={0.85 - i * 0.12} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={styles.chartCard} className="anim">
            <div style={styles.chartTitle}>Cost Distribution</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {pieData.map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ background: '#181c22', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={styles.legend}>
              {pieData.map(d => (
                <div key={d.name} style={styles.legendItem}>
                  <div style={{ ...styles.legendDot, background: d.color }} />
                  <span>{d.name}: {fmt(d.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={styles.exportSection}>
          <div style={styles.chartTitle}>Export Reports</div>
          <div style={styles.exportGrid}>
            {episodes.map(ep => (
              <div key={ep.key} style={styles.exportCard}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{ep.name}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button style={styles.exportBtn} onClick={() => handleExport(ep.key)}>CSV</button>
                  <button style={{ ...styles.exportBtn, background: 'var(--bg4)' }} onClick={() => { api.export.json(ep.key); toast('JSON exported', 'info') }}>JSON</button>
                </div>
              </div>
            ))}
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
  content: { padding: 32, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 24 },
  metricsRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 },
  metricCard: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 },
  metricLabel: { fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: 'var(--text3)', marginBottom: 6 },
  metricVal: { fontSize: 26, fontWeight: 600, fontFamily: "'DM Mono', monospace", letterSpacing: '-0.02em' },
  metricSub: { fontSize: 11, color: 'var(--text3)', marginTop: 4 },
  twoCol: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 },
  chartCard: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 },
  chartTitle: { fontSize: 12, fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase' as const, color: 'var(--text2)', marginBottom: 16 },
  legend: { display: 'flex', justifyContent: 'center', gap: 20, marginTop: 8 },
  legendItem: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' },
  legendDot: { width: 8, height: 8, borderRadius: '50%' },
  exportSection: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 },
  exportGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 },
  exportCard: { background: 'var(--bg3)', borderRadius: 8, padding: 14 },
  exportBtn: { background: 'var(--accent-dim2)', color: 'var(--accent)', border: 'none', borderRadius: 12, padding: '4px 14px', fontSize: 11, cursor: 'pointer', fontFamily: 'Outfit', fontWeight: 600 },
}

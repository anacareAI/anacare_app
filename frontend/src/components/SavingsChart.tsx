import React from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import type { CompareResponse, EpisodeDef } from '../lib/types'
import { fmt } from '../lib/format'

interface Props {
  episodes: EpisodeDef[]
  results: Record<string, CompareResponse>
}

interface TooltipPayload {
  value: number
}

function CustomTooltip({ active, payload, label }: {
  active?: boolean
  payload?: TooltipPayload[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--bg3)',
      border: '1px solid var(--border2)',
      borderRadius: 8,
      padding: '8px 12px',
    }}>
      <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--accent)', fontFamily: "'DM Mono', monospace" }}>
        {fmt(payload[0].value)}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text3)' }}>max insurer savings</div>
    </div>
  )
}

export default function SavingsChart({ episodes, results }: Props) {
  const data = episodes
    .filter(ep => results[ep.key])
    .map(ep => ({
      name: ep.name.replace('Total ', '').replace(' replacement', ' repl.').replace('arthroplasty', ''),
      savings: results[ep.key]?.results[0]?.savings_vs_highest ?? 0,
    }))

  if (!data.length) {
    return (
      <div style={styles.panel}>
        <div style={styles.header}><span style={styles.title}>Savings by Episode</span></div>
        <div style={styles.empty}>Run analysis to see savings breakdown</div>
      </div>
    )
  }

  return (
    <div style={styles.panel}>
      <div style={styles.header}><span style={styles.title}>Savings by Episode</span></div>
      <div style={{ padding: '20px 20px 12px' }}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
            <XAxis
              type="number"
              tickFormatter={v => `$${(v/1000).toFixed(1)}k`}
              tick={{ fill: 'var(--text3)', fontSize: 10, fontFamily: "'DM Mono', monospace" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={110}
              tick={{ fill: 'var(--text2)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            <Bar dataKey="savings" radius={[0, 4, 4, 0]} maxBarSize={20}>
              {data.map((_, i) => (
                <Cell key={i} fill={i === 0 ? 'var(--accent)' : 'rgba(0,229,160,0.4)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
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
  empty: { padding: 32, textAlign: 'center', color: 'var(--text3)', fontSize: 13 },
}

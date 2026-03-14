import React from 'react'
import type { BenefitState } from '../hooks/useCompare'
import { fmtPct } from '../lib/format'

interface Props {
  benefit: BenefitState
  onChange: (b: BenefitState) => void
}

export default function BenefitStatePanel({ benefit, onChange }: Props) {
  const set = (key: keyof BenefitState) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    onChange({ ...benefit, [key]: key === 'coinsurance_rate' ? val / 100 : val })
  }

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.title}>Patient Benefit State</span>
      </div>
      <div style={styles.body}>
        <SliderRow
          label="Deductible remaining"
          value={`$${benefit.deductible_remaining.toLocaleString()}`}
          min={0} max={10000} step={100}
          rawValue={benefit.deductible_remaining}
          onChange={set('deductible_remaining')}
        />
        <SliderRow
          label="Coinsurance rate"
          value={fmtPct(benefit.coinsurance_rate)}
          min={0} max={50} step={5}
          rawValue={benefit.coinsurance_rate * 100}
          onChange={set('coinsurance_rate')}
        />
        <SliderRow
          label="Episode copay"
          value={`$${benefit.episode_copay.toLocaleString()}`}
          min={0} max={500} step={25}
          rawValue={benefit.episode_copay}
          onChange={set('episode_copay')}
        />
      </div>
    </div>
  )
}

interface SliderRowProps {
  label: string
  value: string
  min: number
  max: number
  step: number
  rawValue: number
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

function SliderRow({ label, value, min, max, step, rawValue, onChange }: SliderRowProps) {
  return (
    <div style={styles.row}>
      <div style={styles.rowLabel}>{label}</div>
      <div style={styles.sliderRow}>
        <input type="range" min={min} max={max} step={step} value={rawValue} onChange={onChange} style={{ flex: 1 }} />
        <span style={styles.sliderVal}>{value}</span>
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
  body: { padding: 20, display: 'flex', flexDirection: 'column', gap: 18 },
  row: { display: 'flex', flexDirection: 'column', gap: 8 },
  rowLabel: {
    fontSize: 10,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    fontWeight: 500,
  },
  sliderRow: { display: 'flex', alignItems: 'center', gap: 10 },
  sliderVal: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--accent)',
    minWidth: 56,
    textAlign: 'right',
  },
}

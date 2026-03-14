import React from 'react'

interface MetricCardProps {
  label: string
  value: string
  sub?: string
  highlight?: boolean
  delay?: number
  loading?: boolean
}

export default function MetricCard({ label, value, sub, highlight, delay = 0, loading }: MetricCardProps) {
  return (
    <div
      className="anim"
      style={{
        ...styles.card,
        animationDelay: `${delay}ms`,
        borderTop: highlight ? '2px solid var(--accent)' : '2px solid transparent',
      }}
    >
      <div style={styles.label}>{label}</div>
      {loading ? (
        <>
          <div className="skeleton" style={{ width: 120, height: 28, marginBottom: 6 }} />
          <div className="skeleton" style={{ width: 160, height: 14 }} />
        </>
      ) : (
        <>
          <div style={{ ...styles.value, color: highlight ? 'var(--accent)' : 'var(--text)' }}>
            {value}
          </div>
          {sub && <div style={styles.sub}>{sub}</div>}
        </>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: 'var(--bg2)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: '20px 22px',
    transition: 'border-color 0.2s',
  },
  label: {
    fontSize: 10,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    marginBottom: 10,
    fontWeight: 500,
  },
  value: {
    fontSize: 28,
    fontWeight: 300,
    letterSpacing: '-0.03em',
    lineHeight: 1,
  },
  sub: {
    fontSize: 11,
    color: 'var(--text3)',
    marginTop: 6,
  },
}

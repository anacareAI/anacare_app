import React, { useEffect, useState, useRef } from 'react'
import { api } from '../lib/api'
import type { PipelineRun, WebSocketEvent } from '../lib/types'

export default function PipelineMonitor() {
  const [runs, setRuns] = useState<PipelineRun[]>([])
  const [live, setLive] = useState<WebSocketEvent | null>(null)
  const ws = useRef<WebSocket | null>(null)

  useEffect(() => {
    api.pipeline.list(10).then(setRuns).catch(() => {})
  }, [])

  useEffect(() => {
    const connect = () => {
      const socket = new WebSocket(`ws://${window.location.hostname}:8000/ws/pipeline`)
      socket.onmessage = (e) => {
        const event: WebSocketEvent = JSON.parse(e.data)
        setLive(event)
        if (event.type === 'complete' || event.type === 'error') {
          api.pipeline.list(10).then(setRuns).catch(() => {})
          setTimeout(() => setLive(null), 3000)
        }
      }
      socket.onclose = () => {
        setTimeout(connect, 3000)
      }
      ws.current = socket
    }
    connect()
    return () => ws.current?.close()
  }, [])

  const triggerRun = async () => {
    await api.pipeline.run()
    api.pipeline.list(10).then(setRuns).catch(() => {})
  }

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.title}>Pipeline</span>
        <button style={styles.runBtn} onClick={triggerRun}>Run batch</button>
      </div>

      {live && (live.type === 'progress' || live.type === 'started') && (
        <div style={styles.liveBar}>
          <div style={styles.liveRow}>
            <div style={styles.pulse} />
            <span style={styles.liveLabel}>
              {live.message || `Processing... ${live.progress_pct?.toFixed(0) ?? 0}%`}
            </span>
          </div>
          <div style={styles.trackOuter}>
            <div style={{ ...styles.trackInner, width: `${live.progress_pct ?? 0}%` }} />
          </div>
        </div>
      )}

      {live?.type === 'complete' && (
        <div style={styles.completeBanner}>
          Pipeline complete — ${live.total_savings?.toLocaleString()} total savings identified
        </div>
      )}

      <div style={styles.list}>
        {runs.length === 0 && <div style={styles.empty}>No pipeline runs yet</div>}
        {runs.map(r => (
          <div key={r.id} style={styles.row}>
            <div style={{ ...styles.statusDot, background: statusColor(r.status) }} />
            <div style={{ flex: 1 }}>
              <div style={styles.rowTitle}>
                Run #{r.id} — {r.episode_key || 'All episodes'}
              </div>
              <div style={styles.rowSub}>
                {r.patient_count} patients · {r.status}
                {r.total_savings > 0 && ` · $${r.total_savings.toLocaleString()} savings`}
              </div>
            </div>
            <div style={styles.rowDate}>
              {r.started_at ? new Date(r.started_at).toLocaleDateString() : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function statusColor(s: string) {
  if (s === 'completed') return 'var(--accent)'
  if (s === 'running') return 'var(--blue)'
  if (s === 'failed') return 'var(--red)'
  return 'var(--text3)'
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
    textTransform: 'uppercase' as const,
    color: 'var(--text2)',
  },
  runBtn: {
    background: 'var(--accent)',
    color: '#000',
    border: 'none',
    borderRadius: 16,
    padding: '5px 14px',
    fontFamily: 'Outfit, sans-serif',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
  liveBar: {
    padding: '12px 20px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--accent-dim)',
  },
  liveRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  pulse: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: 'var(--accent)',
    animation: 'pulse 1.5s infinite',
  },
  liveLabel: {
    fontSize: 12,
    color: 'var(--accent)',
    fontWeight: 500,
  },
  trackOuter: {
    height: 4,
    background: 'var(--bg4)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  trackInner: {
    height: '100%',
    background: 'var(--accent)',
    borderRadius: 2,
    transition: 'width 0.3s ease',
  },
  completeBanner: {
    padding: '10px 20px',
    background: 'rgba(0,229,160,0.08)',
    borderBottom: '1px solid var(--border)',
    fontSize: 12,
    color: 'var(--accent)',
    fontWeight: 500,
  },
  list: {
    padding: '8px 0',
    maxHeight: 300,
    overflowY: 'auto',
  },
  empty: {
    padding: '24px 20px',
    textAlign: 'center',
    color: 'var(--text3)',
    fontSize: 12,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 20px',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: 500,
  },
  rowSub: {
    fontSize: 11,
    color: 'var(--text3)',
    marginTop: 1,
  },
  rowDate: {
    fontSize: 11,
    color: 'var(--text3)',
  },
}

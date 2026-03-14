import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react'

type Variant = 'success' | 'error' | 'info' | 'warning'

interface Toast {
  id: number
  message: string
  variant: Variant
  duration: number
}

interface ToastCtx {
  toast: (message: string, variant?: Variant, duration?: number) => void
}

const ToastContext = createContext<ToastCtx>({ toast: () => {} })
export const useToast = () => useContext(ToastContext)

let _nextId = 0

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timers = useRef<Map<number, number>>(new Map())

  const dismiss = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const toast = useCallback((message: string, variant: Variant = 'info', duration = 4000) => {
    const id = ++_nextId
    setToasts(prev => [...prev, { id, message, variant, duration }])
    const timer = window.setTimeout(() => dismiss(id), duration)
    timers.current.set(id, timer)
  }, [dismiss])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div style={styles.container}>
        {toasts.map(t => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

const COLORS: Record<Variant, string> = {
  success: 'var(--accent)',
  error: 'var(--red)',
  warning: 'var(--amber)',
  info: 'var(--blue)',
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const [progress, setProgress] = useState(100)

  useEffect(() => {
    const start = Date.now()
    const tick = () => {
      const elapsed = Date.now() - start
      const pct = Math.max(0, 100 - (elapsed / toast.duration) * 100)
      setProgress(pct)
      if (pct > 0) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [toast.duration])

  const color = COLORS[toast.variant]

  return (
    <div style={styles.toast} onClick={onDismiss}>
      <div style={{ ...styles.indicator, background: color }} />
      <span style={styles.message}>{toast.message}</span>
      <div style={{ ...styles.progressBar, background: color, width: `${progress}%` }} />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'fixed',
    bottom: 24,
    right: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    zIndex: 9999,
    pointerEvents: 'none',
  },
  toast: {
    pointerEvents: 'auto',
    background: 'var(--bg3)',
    border: '1px solid var(--border2)',
    borderRadius: 10,
    padding: '12px 16px 12px 12px',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 280,
    maxWidth: 400,
    cursor: 'pointer',
    position: 'relative',
    overflow: 'hidden',
    animation: 'fadeUp 0.25s ease both',
  },
  indicator: {
    width: 4,
    height: 24,
    borderRadius: 2,
    flexShrink: 0,
  },
  message: {
    fontSize: 13,
    color: 'var(--text)',
    flex: 1,
  },
  progressBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    height: 2,
    transition: 'width 0.1s linear',
    borderRadius: '0 2px 0 0',
    opacity: 0.5,
  },
}

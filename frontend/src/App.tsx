import React, { useState, useEffect, useCallback } from 'react'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Episodes from './pages/Episodes'
import Providers from './pages/Providers'
import SavingsReport from './pages/SavingsReport'
import RateData from './pages/RateData'
import Members from './pages/Members'
import CommandPalette from './components/CommandPalette'
import { ToastProvider, useToast } from './components/Toasts'
import { useTheme } from './hooks/useTheme'

function AppInner() {
  const [page, setPage] = useState('dashboard')
  const [cmdOpen, setCmdOpen] = useState(false)
  const { toast } = useToast()
  const { theme, toggle: toggleTheme } = useTheme()

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setCmdOpen(o => !o)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const commands = [
    { id: 'nav-dashboard', label: 'Go to Dashboard', section: 'Navigation', action: () => setPage('dashboard') },
    { id: 'nav-episodes', label: 'Go to Episodes', section: 'Navigation', action: () => setPage('episodes') },
    { id: 'nav-providers', label: 'Go to Providers', section: 'Navigation', action: () => setPage('providers') },
    { id: 'nav-savings', label: 'Go to Savings Report', section: 'Navigation', action: () => setPage('savings') },
    { id: 'nav-rates', label: 'Go to Rate Data', section: 'Navigation', action: () => setPage('rates') },
    { id: 'nav-members', label: 'Go to Members', section: 'Navigation', action: () => setPage('members') },
    { id: 'action-export-knee', label: 'Export Knee Replacement Report', section: 'Actions', action: () => { window.open('/api/export/report/total_knee_replacement?format=csv', '_blank'); toast('Downloading...', 'info') } },
    { id: 'action-export-hip', label: 'Export Hip Replacement Report', section: 'Actions', action: () => { window.open('/api/export/report/hip_replacement?format=csv', '_blank'); toast('Downloading...', 'info') } },
    { id: 'action-pipeline', label: 'Run Batch Pipeline', section: 'Actions', action: () => { fetch('/api/pipeline/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"episode_key":null}' }); toast('Pipeline started', 'success') } },
    { id: 'action-theme', label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`, section: 'Preferences', action: () => toggleTheme() },
  ]

  const renderPage = useCallback(() => {
    switch (page) {
      case 'dashboard': return <Dashboard />
      case 'episodes': return <Episodes />
      case 'providers': return <Providers />
      case 'savings': return <SavingsReport />
      case 'rates': return <RateData />
      case 'members': return <Members />
      default: return <Dashboard />
    }
  }, [page])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar activePage={page} onNavigate={setPage} theme={theme} onToggleTheme={toggleTheme} />
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {renderPage()}
      </div>
      <CommandPalette commands={commands} open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  )
}

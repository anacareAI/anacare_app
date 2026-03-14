import React, { useEffect, useState } from 'react'
import MetricCard from '../components/MetricCard'
import ProviderTable from '../components/ProviderTable'
import BenefitStatePanel from '../components/BenefitStatePanel'
import EpisodeList from '../components/EpisodeList'
import EpisodeSummary from '../components/EpisodeSummary'
import SavingsChart from '../components/SavingsChart'
import { useCompare, type BenefitState } from '../hooks/useCompare'
import { fmt } from '../lib/format'

export default function Dashboard() {
  const { episodes, results, loading, error, loadEpisodes, runAll, runOne } = useCompare()
  const [activeEpisode, setActiveEpisode] = useState('total_knee_replacement')
  const [plan, setPlan] = useState('Cigna PPO')
  const [stateFilter, setStateFilter] = useState('')
  const [benefit, setBenefit] = useState<BenefitState>({
    deductible_remaining: 500,
    coinsurance_rate: 0.20,
    episode_copay: 0,
  })

  useEffect(() => {
    loadEpisodes()
  }, [loadEpisodes])

  useEffect(() => {
    if (episodes.length > 0) {
      runAll(benefit)
    }
  }, [episodes])

  const handleRunAll = () => runAll(benefit)

  const handleSelectEpisode = (key: string) => {
    setActiveEpisode(key)
    runOne(key, benefit)
  }

  const activeResult = results[activeEpisode]
  const activeEpisodeDef = episodes.find(e => e.key === activeEpisode)
  const allResults = activeResult?.results ?? []
  const activeResults = stateFilter
    ? allResults.filter(r => {
        const hState = r.hospital_id === 'NYP_001' || r.hospital_id === 'MSHS_001' ? 'NY' : 'CA'
        return hState === stateFilter
      })
    : allResults

  // Global metrics across all episodes
  const totalSavings = Object.values(results).reduce(
    (sum, r) => sum + (r.results[0]?.savings_vs_highest ?? 0), 0
  )
  const maxSingleSavings = Math.max(
    ...Object.values(results).map(r => r.results[0]?.savings_vs_highest ?? 0), 0
  )
  const bestProvider = activeResult?.results[0]?.hospital_name ?? '—'
  const patientCost  = activeResult?.results[0]?.total_patient_responsibility ?? 0

  return (
    <div style={styles.root}>

      {/* Topbar */}
      <div style={styles.topbar}>
        <div>
          <div style={styles.topTitle}>Episode Cost Intelligence</div>
          <div style={styles.topSub}>
            {episodes.length} episodes · {loading ? 'Analyzing...' : 'Cigna PPO'}
          </div>
        </div>
        <div style={styles.topControls}>
          <select style={styles.selectPill} value={plan} onChange={e => setPlan(e.target.value)}>
            <option>Cigna PPO</option>
            <option>Cigna HDHP</option>
            <option>Aetna PPO</option>
          </select>
          <select style={styles.selectPill} value={stateFilter} onChange={e => setStateFilter(e.target.value)}>
            <option value="">All states</option>
            <option value="NY">New York</option>
            <option value="CA">California</option>
          </select>
          <button style={styles.runBtn} onClick={handleRunAll} disabled={loading}>
            {loading ? 'Running...' : 'Run analysis'}
          </button>
        </div>
      </div>

      <div style={styles.content}>

        {error && (
          <div style={styles.errorBanner}>
            {error} — make sure the backend is running at localhost:8000
          </div>
        )}

        {/* Metrics row */}
        <div style={styles.metricsRow}>
          <MetricCard label="Max episode savings"    value={fmt(maxSingleSavings)}  sub="vs most expensive provider" highlight delay={0} loading={loading && Object.keys(results).length === 0} />
          <MetricCard label="Total potential savings" value={fmt(totalSavings)}      sub={`${Object.keys(results).length} episodes analyzed`} delay={50} loading={loading && Object.keys(results).length === 0} />
          <MetricCard label="Recommended provider"   value={bestProvider}            sub={`lowest insurer cost · ${plan}`} delay={100} loading={loading && Object.keys(results).length === 0} />
          <MetricCard label="Patient responsibility" value={patientCost > 0 ? fmt(patientCost) : '—'} sub="recommended provider" delay={150} loading={loading && Object.keys(results).length === 0} />
        </div>

        {/* Two-column: table + right panel */}
        <div style={styles.twoCol}>
          <ProviderTable
            results={activeResults}
            episodeName={activeEpisodeDef?.name ?? 'Episode'}
          />
          <div style={styles.rightCol}>
            <BenefitStatePanel benefit={benefit} onChange={setBenefit} />
            <EpisodeSummary result={activeResult} />
          </div>
        </div>

        {/* Bottom row */}
        <div style={styles.bottomRow}>
          <EpisodeList
            episodes={episodes}
            results={results}
            activeKey={activeEpisode}
            onSelect={handleSelectEpisode}
          />
          <SavingsChart episodes={episodes} results={results} />
        </div>

      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  topbar: {
    padding: '20px 32px',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: 'var(--bg)',
    flexShrink: 0,
  },
  topTitle: { fontSize: 18, fontWeight: 500, letterSpacing: '-0.02em' },
  topSub:   { fontSize: 12, color: 'var(--text3)', marginTop: 1 },
  topControls: { display: 'flex', alignItems: 'center', gap: 12 },
  selectPill: {
    background: 'var(--bg3)',
    border: '1px solid var(--border2)',
    borderRadius: 20,
    color: 'var(--text)',
    fontFamily: 'Outfit, sans-serif',
    fontSize: 12,
    padding: '6px 14px',
    cursor: 'pointer',
    outline: 'none',
    appearance: 'none',
  },
  runBtn: {
    background: 'var(--accent)',
    color: '#000',
    border: 'none',
    borderRadius: 20,
    padding: '8px 20px',
    fontFamily: 'Outfit, sans-serif',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  content: {
    padding: '28px 32px',
    overflowY: 'auto',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  metricsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 16,
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: '1fr 340px',
    gap: 20,
    alignItems: 'start',
  },
  rightCol: { display: 'flex', flexDirection: 'column', gap: 20 },
  bottomRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 20,
  },
  errorBanner: {
    background: 'rgba(255,77,106,0.1)',
    border: '1px solid rgba(255,77,106,0.3)',
    borderRadius: 8,
    padding: '10px 16px',
    fontSize: 13,
    color: 'var(--red)',
  },
}

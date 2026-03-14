import React, { useEffect, useState, useRef } from 'react'
import { api } from '../lib/api'
import { fmtPct } from '../lib/format'
import type { Patient } from '../lib/types'
import { useToast } from '../components/Toasts'
import PipelineMonitor from '../components/PipelineMonitor'

export default function Members() {
  const [patients, setPatients] = useState<Patient[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const load = () => {
    api.patients.list({ search, state: stateFilter, limit: 50 }).then(res => {
      setPatients(res.items)
      setTotal(res.total)
    }).catch(() => toast('Failed to load members', 'error'))
  }

  useEffect(() => { load() }, [search, stateFilter])

  const handleDelete = async (id: number) => {
    await api.patients.delete(id)
    toast('Member removed', 'info')
    load()
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const result = await api.patients.import(file)
      toast(`Imported ${result.created} members`, 'success')
      load()
    } catch {
      toast('Import failed', 'error')
    }
    e.target.value = ''
  }

  const handleAddSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    try {
      await api.patients.create({
        name: fd.get('name') as string,
        email: fd.get('email') as string,
        plan_name: fd.get('plan_name') as string || 'Cigna PPO',
        deductible_remaining: parseFloat(fd.get('deductible') as string || '500'),
        coinsurance_rate: parseFloat(fd.get('coinsurance') as string || '0.20'),
        copay: 0,
        out_of_pocket_max: parseFloat(fd.get('oop_max') as string || '8000'),
        state: fd.get('state') as string || 'NY',
        external_id: null,
      })
      toast('Member added', 'success')
      setShowAdd(false)
      load()
    } catch {
      toast('Failed to add member', 'error')
    }
  }

  return (
    <div style={styles.root}>
      <div style={styles.topbar}>
        <div>
          <div style={styles.title}>Member Management</div>
          <div style={styles.sub}>{total} members enrolled</div>
        </div>
        <div style={styles.topActions}>
          <button style={styles.importBtn} onClick={() => fileRef.current?.click()}>
            Import CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleImport} />
          <button style={styles.addBtn} onClick={() => setShowAdd(!showAdd)}>
            {showAdd ? 'Cancel' : '+ Add member'}
          </button>
        </div>
      </div>

      <div style={styles.content}>
        <div style={styles.twoCol}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={styles.filters}>
              <input
                style={styles.searchInput}
                placeholder="Search members..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <select style={styles.filterSelect} value={stateFilter} onChange={e => setStateFilter(e.target.value)}>
                <option value="">All states</option>
                <option value="NY">New York</option>
                <option value="CA">California</option>
              </select>
            </div>

            {showAdd && (
              <form style={styles.addForm} onSubmit={handleAddSubmit}>
                <div style={styles.formGrid}>
                  <input name="name" placeholder="Full name" required style={styles.formInput} />
                  <input name="email" placeholder="Email" type="email" style={styles.formInput} />
                  <select name="plan_name" style={styles.formInput}>
                    <option>Cigna PPO</option>
                    <option>Cigna HDHP</option>
                    <option>Aetna PPO</option>
                  </select>
                  <input name="deductible" placeholder="Deductible ($)" type="number" defaultValue="500" style={styles.formInput} />
                  <input name="coinsurance" placeholder="Coinsurance (0.20)" type="number" step="0.01" defaultValue="0.20" style={styles.formInput} />
                  <input name="oop_max" placeholder="OOP Max ($)" type="number" defaultValue="8000" style={styles.formInput} />
                  <select name="state" style={styles.formInput}>
                    <option value="NY">NY</option>
                    <option value="CA">CA</option>
                  </select>
                  <button type="submit" style={styles.submitBtn}>Add</button>
                </div>
              </form>
            )}

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Member</th>
                    <th style={styles.th}>Plan</th>
                    <th style={styles.th}>State</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Deductible</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Coins.</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>OOP Max</th>
                    <th style={styles.th}></th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p, i) => (
                    <React.Fragment key={p.id}>
                      <tr style={{ animation: `fadeUp 0.2s ease ${Math.min(i, 15) * 25}ms both`, cursor: 'pointer' }} onClick={() => setExpanded(expanded === p.id ? null : p.id)}>
                        <td style={styles.td}>
                          <div style={{ fontWeight: 500 }}>{p.name}</div>
                          <div style={{ fontSize: 10, color: 'var(--text3)' }}>{p.email}</div>
                        </td>
                        <td style={styles.td}>
                          <span style={styles.planBadge}>{p.plan_name}</span>
                        </td>
                        <td style={styles.td}><span style={styles.stateBadge}>{p.state}</span></td>
                        <td style={{ ...styles.td, textAlign: 'right', fontFamily: "'DM Mono', monospace" }}>${p.deductible_remaining.toLocaleString()}</td>
                        <td style={{ ...styles.td, textAlign: 'right', fontFamily: "'DM Mono', monospace" }}>{fmtPct(p.coinsurance_rate)}</td>
                        <td style={{ ...styles.td, textAlign: 'right', fontFamily: "'DM Mono', monospace" }}>${p.out_of_pocket_max.toLocaleString()}</td>
                        <td style={styles.td}>
                          <button style={styles.removeBtn} onClick={(e) => { e.stopPropagation(); handleDelete(p.id) }}>x</button>
                        </td>
                      </tr>
                      {expanded === p.id && (
                        <tr>
                          <td colSpan={7} style={styles.expandCell}>
                            <div style={styles.expandContent}>
                              <div style={styles.expandLabel}>Member #{p.id}</div>
                              <div style={styles.expandRow}>
                                <span>External ID: {p.external_id || '—'}</span>
                                <span>Created: {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}</span>
                                <span>Copay: ${p.copay}</span>
                              </div>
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

          <div style={styles.rightCol}>
            <PipelineMonitor />
          </div>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  topbar: { padding: '20px 32px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 },
  title: { fontSize: 18, fontWeight: 500, letterSpacing: '-0.02em' },
  sub: { fontSize: 12, color: 'var(--text3)', marginTop: 1 },
  topActions: { display: 'flex', gap: 10 },
  importBtn: { background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border2)', borderRadius: 20, padding: '8px 18px', fontFamily: 'Outfit', fontSize: 12, cursor: 'pointer' },
  addBtn: { background: 'var(--accent)', color: '#000', border: 'none', borderRadius: 20, padding: '8px 20px', fontFamily: 'Outfit', fontSize: 12, fontWeight: 600, cursor: 'pointer' },
  content: { padding: 32, overflowY: 'auto', flex: 1 },
  twoCol: { display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24, alignItems: 'start' },
  rightCol: { position: 'sticky' as const, top: 0 },
  filters: { display: 'flex', gap: 10 },
  searchInput: { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 20, padding: '8px 16px', color: 'var(--text)', fontFamily: 'Outfit', fontSize: 12, outline: 'none', flex: 1 },
  filterSelect: {},
  addForm: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, alignItems: 'end' },
  formInput: { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontFamily: 'Outfit', fontSize: 12, outline: 'none' },
  submitBtn: { background: 'var(--accent)', color: '#000', border: 'none', borderRadius: 8, padding: '8px 16px', fontFamily: 'Outfit', fontSize: 12, fontWeight: 600, cursor: 'pointer' },
  tableWrap: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse' as const },
  th: { textAlign: 'left' as const, padding: '10px 14px', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' as const, color: 'var(--text3)', borderBottom: '1px solid var(--border)' },
  td: { padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: 12 },
  planBadge: { background: 'var(--accent-dim)', color: 'var(--accent)', padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 600 },
  stateBadge: { background: 'var(--bg4)', padding: '2px 8px', borderRadius: 4, fontSize: 10, fontFamily: "'DM Mono', monospace" },
  removeBtn: { background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 14 },
  expandCell: { padding: '12px 14px', background: 'var(--bg3)' },
  expandContent: { },
  expandLabel: { fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: 'var(--text3)', marginBottom: 6 },
  expandRow: { display: 'flex', gap: 24, fontSize: 12, color: 'var(--text2)' },
}

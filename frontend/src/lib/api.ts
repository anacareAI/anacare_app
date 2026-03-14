import type {
  CompareRequest, CompareResponse, EpisodeDef, Patient, PatientDetail,
  PaginatedResponse, PipelineRun, Hospital, CptCode, RateRow,
} from './types'

const BASE = '/api'

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Request failed')
  }
  return res.json()
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path)
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.statusText}`)
  return res.json()
}

async function del<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path, { method: 'DELETE' })
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.statusText}`)
  return res.json()
}

export const api = {
  episodes: (): Promise<EpisodeDef[]> =>
    get('/episodes'),

  compare: (req: CompareRequest): Promise<CompareResponse> =>
    post('/compare', req),

  cptCodes: (): Promise<CptCode[]> =>
    get('/cpt-codes'),

  hospitals: (): Promise<Hospital[]> =>
    get('/hospitals'),

  rates: (params?: { cpt_code?: string; hospital_id?: string; state?: string }): Promise<RateRow[]> => {
    const qs = new URLSearchParams()
    if (params?.cpt_code) qs.set('cpt_code', params.cpt_code)
    if (params?.hospital_id) qs.set('hospital_id', params.hospital_id)
    if (params?.state) qs.set('state', params.state)
    const q = qs.toString()
    return get(`/rates${q ? '?' + q : ''}`)
  },

  patients: {
    list: (params?: { search?: string; state?: string; plan?: string; skip?: number; limit?: number }): Promise<PaginatedResponse<Patient>> => {
      const qs = new URLSearchParams()
      if (params?.search) qs.set('search', params.search)
      if (params?.state) qs.set('state', params.state)
      if (params?.plan) qs.set('plan', params.plan)
      if (params?.skip) qs.set('skip', String(params.skip))
      if (params?.limit) qs.set('limit', String(params.limit))
      const q = qs.toString()
      return get(`/patients${q ? '?' + q : ''}`)
    },

    get: (id: number): Promise<PatientDetail> =>
      get(`/patients/${id}`),

    create: (data: Omit<Patient, 'id' | 'created_at'>): Promise<{ id: number; name: string }> =>
      post('/patients', data),

    delete: (id: number): Promise<{ deleted: number }> =>
      del(`/patients/${id}`),

    import: async (file: File): Promise<{ created: number; errors: { row: number; error: string }[] }> => {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(BASE + '/patients/import', { method: 'POST', body: form })
      if (!res.ok) throw new Error('Import failed')
      return res.json()
    },
  },

  pipeline: {
    run: (episode_key?: string): Promise<{ run_id: number; status: string }> =>
      post('/pipeline/run', { episode_key: episode_key || null }),

    list: (limit = 20): Promise<PipelineRun[]> =>
      get(`/pipeline/runs?limit=${limit}`),

    get: (id: number): Promise<PipelineRun> =>
      get(`/pipeline/runs/${id}`),
  },

  export: {
    csv: (episodeKey: string) =>
      window.open(`${BASE}/export/report/${episodeKey}?format=csv`, '_blank'),

    json: (episodeKey: string): Promise<any> =>
      get(`/export/report/${episodeKey}?format=json`),
  },
}

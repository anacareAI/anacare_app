export interface LineItem {
  cpt_code: string
  description: string
  negotiated_rate: number
  deductible_applied: number
  coinsurance_owed: number
  patient_responsibility: number
  insurer_responsibility: number
}

export interface ProviderResult {
  hospital_id: string
  hospital_name: string
  line_items: LineItem[]
  episode_copay: number
  total_negotiated_rate: number
  total_patient_responsibility: number
  total_insurer_responsibility: number
  savings_vs_highest: number
  network_tier?: string
  cost_confidence?: string
  oop_max_applied?: boolean
}

export interface CompareResponse {
  episode_key: string
  episode_name: string
  cpt_codes: string[]
  results: ProviderResult[]
}

export interface EpisodeDef {
  key: string
  name: string
  primary_cpt: string
  cpt_codes: string[]
}

export interface CompareRequest {
  episode_key: string
  deductible_remaining: number
  coinsurance_rate: number
  episode_copay?: number
  out_of_pocket_max?: number
}

export interface Patient {
  id: number
  external_id: string | null
  name: string
  email: string | null
  plan_name: string
  deductible_remaining: number
  coinsurance_rate: number
  copay: number
  out_of_pocket_max: number
  state: string
  created_at: string | null
}

export interface PatientDetail extends Patient {
  history: CompareHistoryItem[]
}

export interface CompareHistoryItem {
  id: number
  episode_key: string
  recommended_hospital: string
  savings: number
  total_patient_cost: number
  total_insurer_cost: number
  created_at: string | null
}

export interface PaginatedResponse<T> {
  total: number
  skip: number
  limit: number
  items: T[]
}

export interface PipelineRun {
  id: number
  status: 'pending' | 'running' | 'completed' | 'failed'
  episode_key: string | null
  patient_count: number
  processed_count: number
  progress_pct: number
  total_savings: number
  started_at: string | null
  completed_at: string | null
  error_msg: string | null
}

export interface Hospital {
  hospital_id: string
  hospital_name: string
  state: string
  cpt_count: number
  avg_negotiated_rate: number
}

export interface CptCode {
  code: string
  description: string
}

export interface RateRow {
  hospital_id: string
  hospital_name: string
  state: string
  cpt_code: string
  description: string
  negotiated_rate: number
}

export interface WebSocketEvent {
  type: 'started' | 'progress' | 'complete' | 'error'
  run_id: number
  progress_pct?: number
  processed?: number
  total?: number
  message?: string
  total_savings?: number
  error?: string
}

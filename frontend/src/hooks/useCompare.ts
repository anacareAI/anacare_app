import { useState, useCallback } from 'react'
import { api } from '../lib/api'
import type { CompareResponse, EpisodeDef } from '../lib/types'

export interface BenefitState {
  deductible_remaining: number
  coinsurance_rate: number
  episode_copay: number
}

export function useCompare() {
  const [episodes, setEpisodes] = useState<EpisodeDef[]>([])
  const [results, setResults] = useState<Record<string, CompareResponse>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadEpisodes = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.episodes()
      setEpisodes(data)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const runOne = useCallback(async (episodeKey: string, benefit: BenefitState) => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.compare({
        episode_key: episodeKey,
        deductible_remaining: benefit.deductible_remaining,
        coinsurance_rate: benefit.coinsurance_rate,
        episode_copay: benefit.episode_copay,
      })
      setResults(prev => ({ ...prev, [episodeKey]: data }))
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const runAll = useCallback(async (benefit: BenefitState) => {
    setLoading(true)
    setError(null)
    try {
      const all = await Promise.all(
        episodes.map(ep =>
          api.compare({
            episode_key: ep.key,
            deductible_remaining: benefit.deductible_remaining,
            coinsurance_rate: benefit.coinsurance_rate,
            episode_copay: benefit.episode_copay,
          })
        )
      )
      const map: Record<string, CompareResponse> = {}
      all.forEach(r => { map[r.episode_key] = r })
      setResults(map)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [episodes])

  return { episodes, results, loading, error, loadEpisodes, runAll, runOne }
}

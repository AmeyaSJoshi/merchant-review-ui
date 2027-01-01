import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, isPending } from './client'
import { useApi } from './context'
import { displayName, mayLackSpaces } from '@/lib/name'
import type { HistoryItem, Run } from './types'

const POLL_MS = 1000
const BACKOFF_MS = 5000

export const runKey = (mode: string, runId: string) => [mode, 'run', runId]

export function useRun(runId: string) {
  const api = useApi()
  return useQuery({
    queryKey: runKey(api.mode, runId),
    queryFn: () => api.get(runId),
    retry: false,
    staleTime: (query) => (query.state.data && !isPending(query.state.data) ? Infinity : 0),
    refetchInterval: (query) => {
      const { data, error } = query.state
      // Keep trying through an outage so a running investigation reconnects by itself.
      if (error) return error instanceof ApiError && error.retryable ? BACKOFF_MS : false
      return data && isPending(data) ? POLL_MS : false
    },
  })
}

/** History only carries the stored name. The spacing, when it was lost, is in the finished report. */
export function useMerchantName(item: HistoryItem) {
  const api = useApi()
  const { data } = useQuery({
    queryKey: runKey(api.mode, item.run_id),
    queryFn: () => api.get(item.run_id),
    enabled: mayLackSpaces(item.merchant_name) && (item.status === 'completed' || item.status === 'partial'),
    staleTime: Infinity,
    retry: false,
  })
  return data ? displayName(data) : item.merchant_name
}

export function useCancelRun(runId: string) {
  const api = useApi()
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.cancel(runId),
    onSuccess: (run: Run) => {
      client.setQueryData(runKey(api.mode, runId), run)
      client.invalidateQueries({ queryKey: [api.mode, 'history'] })
    },
  })
}

export function useEvidenceImage(runId: string, key: string | null, sha256?: string) {
  const api = useApi()
  return useQuery({
    queryKey: [api.mode, 'evidence', runId, key],
    queryFn: () => api.evidence(runId, key!, sha256!),
    enabled: Boolean(key && sha256),
    staleTime: Infinity,
    retry: (count, error) => count < 2 && error instanceof ApiError && error.retryable,
  })
}

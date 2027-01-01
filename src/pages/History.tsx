import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { HistoryFilters, RunStatus } from '@/api/types'
import { HistoryList } from '@/components/HistoryList'

const KEYS = ['merchant', 'status', 'since', 'until'] as const

export function History() {
  const [params, setParams] = useSearchParams()
  const text = params.toString()
  const filters = useMemo<HistoryFilters>(() => {
    const p = new URLSearchParams(text)
    return {
      merchant: p.get('merchant') ?? undefined,
      status: (p.get('status') as RunStatus) ?? undefined,
      since: p.get('since') ?? undefined,
      until: p.get('until') ?? undefined,
    }
  }, [text])
  const onChange = useCallback(
    (next: HistoryFilters) => {
      const p = new URLSearchParams()
      for (const key of KEYS) if (next[key]) p.set(key, next[key])
      setParams(p, { replace: true })
    },
    [setParams],
  )
  return (
    <div className="wrap max-w-5xl pt-10">
      <h1 className="text-2xl">Investigation history</h1>
      <p className="mt-2 mb-6 text-ink-2">Newest first. Dates are in UTC.</p>
      <HistoryList filters={filters} onChange={onChange} pageSize={20} dates />
    </div>
  )
}

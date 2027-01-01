import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { Result, Run, Specialist } from '@/api/types'
import { evidenceKey, evidenceUses, type Use } from '@/lib/evidence'

interface ReportValue {
  run: Run
  result: Result
  uses: Map<string, Use[]>
  keyFor: (specialist: Specialist, localId?: string | null) => string | null
  /** Opens the viewer. `record` marks one customer account on the screenshot. */
  open: (key: string, record?: number) => void
  close: () => void
  active: { key: string; record?: number } | null
}

const ReportContext = createContext<ReportValue | null>(null)

export function ReportProvider({ run, children }: { run: Run; children: ReactNode }) {
  const [params, setParams] = useSearchParams()
  const result = run.result!
  const uses = useMemo(() => evidenceUses(run), [run])
  const keyFor = useCallback(
    (specialist: Specialist, localId?: string | null) => evidenceKey(result, specialist, localId),
    [result],
  )
  const update = useCallback(
    (key: string | null, record?: number) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          next.delete('evidence')
          next.delete('account')
          if (key) next.set('evidence', key)
          if (record !== undefined) next.set('account', String(record))
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  )
  const key = params.get('evidence')
  const account = params.get('account')
  const active = key ? { key, record: account === null ? undefined : Number(account) } : null
  return (
    <ReportContext
      value={{ run, result, uses, keyFor, open: update, close: () => update(null), active }}
    >
      {children}
    </ReportContext>
  )
}

export function useReport() {
  const value = useContext(ReportContext)
  if (!value) throw new Error('useReport must be used inside a ReportProvider')
  return value
}

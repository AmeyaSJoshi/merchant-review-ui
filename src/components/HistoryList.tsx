import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { describeError, isPending } from '@/api/client'
import { useApi } from '@/api/context'
import type { HistoryFilters, RunStatus } from '@/api/types'
import { STATUS_LABEL } from '@/lib/labels'
import { HistoryTable, TableSkeleton } from './HistoryTable'
import { Button } from './ui/button'
import { Input } from './ui/field'
import { Empty, Notice } from './ui/misc'

const STATUSES: RunStatus[] = ['completed', 'partial', 'running', 'queued', 'failed', 'cancelled']

export function HistoryList({
  filters,
  onChange,
  pageSize,
  dates,
  footer,
}: {
  filters: HistoryFilters
  onChange: (next: HistoryFilters) => void
  pageSize: number
  dates?: boolean
  footer?: ReactNode
}) {
  const api = useApi()
  const [term, setTerm] = useState(filters.merchant ?? '')
  useEffect(() => setTerm(filters.merchant ?? ''), [filters.merchant])
  useEffect(() => {
    if (term.trim() === (filters.merchant ?? '')) return
    const timer = setTimeout(() => onChange({ ...filters, merchant: term.trim() || undefined }), 300)
    return () => clearTimeout(timer)
  }, [term, filters, onChange])

  const query = useInfiniteQuery({
    queryKey: [api.mode, 'history', filters, pageSize],
    queryFn: async ({ pageParam }) => {
      const page = await api.list({ ...filters, limit: pageSize, offset: pageParam })
      // A name shown as "Peak Design" may be stored as "Peakdesign".
      const joined = filters.merchant?.replace(/\s+/g, '')
      if (page.items.length || !joined || joined === filters.merchant) return page
      return api.list({ ...filters, merchant: joined, limit: pageSize, offset: pageParam })
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.next_offset ?? undefined,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
    refetchInterval: (q) => {
      if (q.state.error) return 10_000
      return q.state.data?.pages.some((p) => p.items.some(isPending)) ? 3000 : false
    },
  })
  // New runs can shift offsets between pages, so the same run may arrive twice.
  const items = [
    ...new Map((query.data?.pages ?? []).flatMap((p) => p.items).map((i) => [i.run_id, i])).values(),
  ]
  const filtered = Boolean(filters.merchant || filters.status || filters.since || filters.until)

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="relative min-w-52 flex-1 sm:max-w-96">
          <Search aria-hidden className="absolute top-3 left-3 size-4 text-ink-3" />
          <Input
            type="search"
            aria-label="Search by merchant name"
            placeholder="Search by merchant name"
            className="pl-9.5"
            value={term}
            maxLength={500}
            onChange={(e) => setTerm(e.target.value)}
          />
        </div>
        {dates && (
          <>
            {(['since', 'until'] as const).map((key) => (
              <label key={key} className="flex items-center gap-2 text-ink-2">
                {key === 'since' ? 'From' : 'To'}
                <Input
                  type="date"
                  className="w-38"
                  value={filters[key] ?? ''}
                  onChange={(e) => onChange({ ...filters, [key]: e.target.value || undefined })}
                />
              </label>
            ))}
          </>
        )}
        {filtered && (
          <Button variant="ghost" onClick={() => { setTerm(''); onChange({}) }}>
            Clear filters
          </Button>
        )}
      </div>

      <div role="group" aria-label="Filter by status" className="mb-4 flex gap-1.5 overflow-x-auto p-0.5">
        {[undefined, ...STATUSES].map((s) => (
          <Button
            key={s ?? 'any'}
            size="sm"
            aria-pressed={filters.status === s}
            variant={filters.status === s ? 'primary' : 'secondary'}
            className="rounded-full"
            onClick={() => onChange({ ...filters, status: s })}
          >
            {s ? STATUS_LABEL[s] : 'Any status'}
          </Button>
        ))}
      </div>

      {query.error ? (
        <Notice
          tone="red"
          role="alert"
          title={describeError(query.error).title}
          action={<Button size="sm" onClick={() => query.refetch()}>Try again</Button>}
        >
          {describeError(query.error).body}
          {items.length > 0 && ' The list below may be out of date.'}
        </Notice>
      ) : null}
      {query.isPending && <TableSkeleton />}
      {items.length > 0 && (
        <div className={query.error ? 'mt-3' : undefined}>
          <HistoryTable items={items} />
        </div>
      )}
      {query.isSuccess && items.length === 0 &&
        (filtered ? (
          <Empty title="No investigations match these filters">Change or clear the filters to see more.</Empty>
        ) : (
          <Empty title="No investigations yet">Start one with a merchant’s website address.</Empty>
        ))}
      <div className="mt-3 flex items-center gap-3">
        {query.hasNextPage && !footer && (
          <Button onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? 'Loading' : 'Show more'}
          </Button>
        )}
        {items.length > 0 && footer}
      </div>
    </div>
  )
}

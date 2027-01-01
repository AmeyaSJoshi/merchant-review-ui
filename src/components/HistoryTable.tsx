import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { useApi } from '@/api/context'
import { useMerchantName } from '@/api/queries'
import type { HistoryItem } from '@/api/types'
import { formatDateTime } from '@/lib/format'
import { Status } from './Status'
import { Tag } from './ui/misc'

const MerchantName = ({ item }: { item: HistoryItem }) => useMerchantName(item)

export function HistoryTable({ items }: { items: HistoryItem[] }) {
  const { mode } = useApi()
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full text-left">
        <thead className="border-b bg-canvas text-xs text-ink-2">
          <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:font-semibold">
            <th scope="col">Merchant</th>
            <th scope="col">Status</th>
            <th scope="col" className="hidden sm:table-cell">Started</th>
            <th scope="col" className="hidden xl:table-cell">ID</th>
            <th scope="col" className="w-8"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => (
            <tr key={item.run_id} className="relative hover:bg-canvas [&>td]:px-4 [&>td]:py-3.5">
              <td className="min-w-0">
                <Link
                  to={`/${mode}/investigations/${item.run_id}`}
                  className="text-base font-semibold break-words after:absolute after:inset-0"
                >
                  <MerchantName item={item} />
                </Link>
                {item.mode === 'replay' && mode === 'live' && (
                  <Tag tone="mark" className="ml-2">Synthetic test</Tag>
                )}
                <span className="block text-xs text-ink-3 sm:hidden">{formatDateTime(item.created_at)}</span>
              </td>
              <td><Status state={item.status} /></td>
              <td className="tabular hidden whitespace-nowrap text-ink-2 sm:table-cell">
                {formatDateTime(item.created_at)}
              </td>
              <td className="tabular hidden text-ink-3 xl:table-cell">{item.run_id.slice(0, 8)}</td>
              <td className="text-ink-3"><ChevronRight aria-hidden className="size-4" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading investigations" className="divide-y divide-line rounded-md border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex animate-pulse gap-8 px-3.5 py-3.5">
          <span className="h-3.5 w-44 rounded bg-line" />
          <span className="h-3.5 w-20 rounded bg-line" />
        </div>
      ))}
    </div>
  )
}

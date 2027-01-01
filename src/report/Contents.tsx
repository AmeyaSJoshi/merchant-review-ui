import type { ReactNode } from 'react'
import { Link } from 'react-router'

export interface ContentsItem {
  id: string
  label: string
  count?: number
}

/** A long section with a list of what is in it, beside it on wide screens and above it on narrow ones. */
export function WithContents({ items, children }: { items: ContentsItem[]; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="On this page" className="lg:sticky lg:top-22 lg:self-start">
        <ul className="flex gap-1 overflow-x-auto lg:-ml-3 lg:grid">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to={{ hash: item.id }}
                replace
                className="flex items-baseline justify-between gap-3 rounded-md px-3 py-2 font-medium text-ink-2 hover:bg-canvas hover:text-ink max-lg:border max-lg:whitespace-nowrap"
              >
                {item.label}
                {item.count !== undefined && <span className="tabular text-xs text-ink-3">{item.count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-12">{children}</div>
    </div>
  )
}

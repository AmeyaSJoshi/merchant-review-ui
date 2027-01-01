import { useState } from 'react'
import type { ProductComparison } from '@/api/types'
import { formatMoney } from '@/lib/format'
import { chartRows } from '@/lib/prices'
import { cn } from '@/lib/utils'

/** Dot plot: one row per seller on a shared price axis, with the median and review band. */
export function PriceChart({ product }: { product: ProductComparison }) {
  const [active, setActive] = useState<number | null>(null)
  const currency = product.merchant.currency
  const rows = chartRows(product, (l) => formatMoney(l.price, l.currency) ?? '')
  if (rows.length < 2) return null

  const median = product.metrics.median ? Number(product.metrics.median) : null
  const threshold = Number(product.metrics.threshold_percent) / 100
  const band = median ? [median * (1 - threshold), median * (1 + threshold)] : null
  const values = [...rows.map((r) => r.price), ...(band ?? [])]
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = (high - low || high * 0.1) * 0.08
  const min = Math.max(0, low - pad)
  const max = high + pad
  const at = (value: number) => `${((value - min) / (max - min)) * 100}%`
  const ticks = niceTicks(min, max)

  return (
    <figure className="rounded-lg border p-4 sm:p-5">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold">Listed item price by seller{currency && `, ${currency}`}</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-accent" /> This merchant</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-ink-3" /> Comparable sellers</span>
          {band && (
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-4 bg-line" /> Within {product.metrics.threshold_percent}% of the median
            </span>
          )}
        </span>
      </figcaption>
      <div className="grid grid-cols-[minmax(5rem,auto)_minmax(0,1fr)] gap-x-4">
        <div aria-hidden />
        <div className="relative h-6">
          {median !== null && (
            <span className="absolute bottom-1 -translate-x-1/2 text-xs font-medium whitespace-nowrap" style={{ left: at(median) }}>
              Median {formatMoney(product.metrics.median, null)}
            </span>
          )}
        </div>
        <div>
          {rows.map((row, i) => (
            <p key={i} className={cn('flex h-9 max-w-44 items-center truncate', row.kind === 'merchant' && 'font-semibold')}>{row.name}</p>
          ))}
        </div>
        <div className="relative">
          {band && <div className="absolute inset-y-0 bg-line/60" style={{ left: at(band[0]), right: `calc(100% - ${at(band[1])})` }} />}
          {ticks.map((t) => <div key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: at(t) }} />)}
          {median !== null && <div className="absolute inset-y-0 w-px bg-ink" style={{ left: at(median) }} />}
          {rows.map((row, i) => (
            <div
              key={i}
              tabIndex={0}
              role="img"
              aria-label={`${row.name}: ${row.label}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="relative h-9 rounded hover:bg-accent-soft/50"
            >
              <span
                className={cn('absolute top-1/2 size-3 -translate-1/2 rounded-full ring-2 ring-white', row.kind === 'merchant' ? 'bg-accent' : 'bg-ink-3')}
                style={{ left: at(row.price) }}
              />
              {(rows.length <= 8 || row.kind === 'merchant' || active === i) && (
                <span
                  className={cn('tabular absolute top-1/2 -translate-y-1/2 rounded bg-white/90 px-1 text-xs font-semibold whitespace-nowrap', row.kind !== 'merchant' && active !== i && 'max-sm:hidden', row.price > (min + max) / 2 && '-translate-x-full')}
                  style={{ left: `calc(${at(row.price)} ${row.price > (min + max) / 2 ? '-' : '+'} 10px)` }}
                >
                  {row.label}
                </span>
              )}
            </div>
          ))}
        </div>
        <div aria-hidden />
        <div aria-hidden className="relative h-5 border-t border-line-2">
          {ticks.map((t) => (
            <span key={t} className="tabular absolute top-1 -translate-x-1/2 text-xs text-ink-3" style={{ left: at(t) }}>{t.toLocaleString('en-US')}</span>
          ))}
        </div>
      </div>
    </figure>
  )
}

function niceTicks(min: number, max: number) {
  const raw = (max - min) / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw)!
  const ticks: number[] = []
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(Number(t.toFixed(6)))
  return ticks
}

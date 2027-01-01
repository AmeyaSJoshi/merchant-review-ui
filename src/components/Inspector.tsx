import type { ProgressState } from '@/api/types'
import { cn } from '@/lib/utils'

const SHAPE = {
  website: { fill: 'fill-website', eyes: 41 },
  pricing: { fill: 'fill-pricing', eyes: 37 },
  reviews: { fill: 'fill-reviews', eyes: 28 },
}
export type InspectorKind = keyof typeof SHAPE

/** Seller and image checks read reviews too, so they share that character. */
export const inspectorFor = (key: string): InspectorKind =>
  key === 'website' || key === 'pricing' ? key : 'reviews'

/**
 * A specialist. The eyes say what it is doing: scanning while it runs, open when it
 * finished, one shut when partial, both shut when it has nothing. They never smile or
 * frown, because a finished check is not a verdict. Always pair it with the written status.
 */
export function Inspector({ kind, state = 'completed', className }: { kind: InspectorKind; state?: ProgressState; className?: string }) {
  const { fill, eyes: y } = SHAPE[kind]
  const open = state === 'running' || state === 'completed'
  const half = state === 'partial'
  const eye = (x: number, isOpen: boolean) =>
    isOpen ? (
      <circle cx={x} cy={y} r="7" className="fill-white" />
    ) : (
      <path d={`M${x - 5} ${y}h10`} className="stroke-ink" strokeWidth="3" strokeLinecap="round" />
    )
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={cn('size-12 shrink-0', className)}>
      <g className={open || half ? fill : 'fill-line-2'}>
        {kind === 'website' && <rect x="4" y="13" width="56" height="47" rx="10" />}
        {kind === 'pricing' && (
          <path fillRule="evenodd" d="M27 5.5a8 8 0 0 1 10 0l14 11.3a8 8 0 0 1 3 6.2V52a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V23a8 8 0 0 1 3-6.2ZM32 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
        )}
        {kind === 'reviews' && <path d="M16 6h32a12 12 0 0 1 12 12v20a12 12 0 0 1-12 12H31L19.5 59.5A2 2 0 0 1 16 58V50A12 12 0 0 1 4 38V18A12 12 0 0 1 16 6Z" />}
      </g>
      {kind === 'website' && (
        <g className="fill-ink">
          <circle cx="13" cy="22" r="2" /><circle cx="20" cy="22" r="2" /><circle cx="27" cy="22" r="2" />
        </g>
      )}
      {eye(22, open || half)}
      {eye(42, open)}
      <g className={cn('fill-ink', state === 'running' ? 'pupils-scan' : 'pupils')}>
        {(open || half) && <circle cx="22" cy={y} r="3.5" />}
        {open && <circle cx="42" cy={y} r="3.5" />}
      </g>
    </svg>
  )
}

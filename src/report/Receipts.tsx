import type { PolicyFinding } from '@/api/types'
import { scopeLabel } from '@/lib/labels'
import { hostOf } from '@/lib/format'
import { EvidenceRef } from './EvidenceRef'
import { useReport } from './context'

const TERMS = ['return_days', 'final_sale', 'returns_denied', 'refunds_denied']

/** The return terms each side published, if both did. */
export function opposingTerms(findings: PolicyFinding[]) {
  const side = (name: PolicyFinding['side']) => {
    const seen = new Set<string>()
    return findings.filter((f) => {
      const key = f.evidence_id + f.excerpt
      if (f.side !== name || !TERMS.includes(f.field) || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  const pair = { storefront: side('storefront'), destination: side('destination') }
  return pair.storefront.length && pair.destination.length ? pair : null
}

/** The merchant's own words from each side, laid next to each other like two receipts. */
export function Receipts({ findings }: { findings: PolicyFinding[] }) {
  const { run, result } = useReport()
  const pair = opposingTerms(findings)
  if (!pair) return null
  return (
    <div className="grid gap-3 rounded-md bg-canvas p-3 sm:grid-cols-2 sm:gap-5 sm:p-5">
      {(['storefront', 'destination'] as const).map((side) => (
        <div key={side} className="receipt min-w-0 self-start bg-white px-4 pt-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-dashed border-line-2 pb-2">
            <span className="font-semibold">{side === 'storefront' ? 'Storefront says' : 'Checkout says'}</span>
            <span className="text-xs text-ink-3">{hostOf(side === 'storefront' ? run.request.storefront_url : result.checkout)}</span>
          </p>
          {pair[side].map((f) => (
            <div key={f.evidence_id + f.excerpt} className="pt-3">
              <p className="text-base break-words"><q className="bg-mark-soft box-decoration-clone px-0.5">{f.excerpt}</q></p>
              <p className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-3">
                {scopeLabel(f.scope)} <EvidenceRef specialist="website" id={f.evidence_id} />
              </p>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

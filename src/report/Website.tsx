import type { PolicyFinding, Visit } from '@/api/types'
import { Empty, Notice, Section, Tag } from '@/components/ui/misc'
import { hostOf } from '@/lib/format'
import { COMPARISON_LABEL, explainGap, fieldLabel, handoffLabel, outcomeLabel, scopeLabel } from '@/lib/labels'
import { useReport } from './context'
import { EvidenceRef, EvidenceThumb } from './EvidenceRef'
import { SourceLink } from './EvidenceViewer'
import { Unavailable } from './Unavailable'

/** Each finding lands in the first topic that claims its field. */
const TOPICS: { id: string; title: string; fields: string[]; scopes?: string[]; missing: string }[] = [
  {
    id: 'returns',
    title: 'Returns and refunds',
    fields: ['return_days', 'return_eligibility', 'return_cost', 'returns_excerpt', 'refund_time', 'restocking_fee', 'final_sale', 'returns_denied', 'refunds_denied', 'uncertain_terms', 'exclusion'],
    missing: 'No return or refund terms were captured.',
  },
  {
    id: 'shipping',
    title: 'Shipping',
    fields: ['shipping_time', 'shipping_excerpt', 'fulfillment'],
    missing: 'No shipping terms were captured.',
  },
  {
    id: 'subscriptions',
    title: 'Subscriptions and recurring charges',
    fields: ['renewal', 'recurring_charge', 'cancellation', 'subscription_excerpt'],
    missing: 'No subscription or renewal terms were captured.',
  },
  {
    id: 'identity',
    title: 'Merchant identity and contact',
    fields: ['seller', 'operator', 'support', 'processor', 'marketplace'],
    missing: 'No seller, operator or contact details were captured.',
  },
  { id: 'legal', title: 'Terms and privacy', fields: ['privacy_use', 'privacy_excerpt', 'terms_excerpt'], missing: '' },
]

export function Website() {
  const { run, result } = useReport()
  const site = result.website
  if (!site) return <Unavailable name="website" />

  const claimed = new Set(TOPICS.flatMap((t) => t.fields))
  const rest = site.findings.filter((f) => !claimed.has(f.field))
  const incomplete = run.progress.website?.state !== 'completed'

  return (
    <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-9">
      {(incomplete || site.gaps.length > 0) && (
        <Notice tone="amber" title="The website check is incomplete">
          {site.gaps.length ? (
            <ul>{site.gaps.map((gap) => <li key={gap}>{explainGap(gap)}</li>)}</ul>
          ) : (
            explainGap(run.progress.website?.detail || 'Some pages could not be checked.')
          )}
        </Notice>
      )}

      <Section title="Storefront and checkout compared">
        <div className="grid gap-5 rounded-lg border p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto]">
          <dl className="grid content-start gap-4 [&_dt]:text-xs [&_dt]:text-ink-3">
            <div>
              <dt>Return terms</dt>
              <dd>
                <span className="mr-2 font-semibold">{COMPARISON_LABEL[site.comparison.outcome] ?? site.comparison.outcome}</span>
                {site.comparison.outcome === 'possible-conflict' && <Tag tone="amber">Possible contradiction</Tag>}
                <span className="block text-ink-2">{explainGap(site.comparison.reason)}</span>
              </dd>
            </div>
            <div>
              <dt>Checkout destination</dt>
              <dd>
                <span className="font-semibold">{handoffLabel(site.handoff)}</span>
                <span className="block text-ink-2">
                  {site.destination_domain ? (
                    <>Customers are sent to <span className="font-medium text-ink">{site.destination_domain}</span>{site.destination_domain !== hostOf(run.request.storefront_url) && ', a different domain from the storefront'}.</>
                  ) : result.checkout ? (
                    <>Checkout link found: <SourceLink url={result.checkout} /></>
                  ) : (
                    'No checkout page was found on the pages checked.'
                  )}
                </span>
              </dd>
            </div>
          </dl>
          {site.comparison.evidence_ids.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {site.comparison.evidence_ids.map((id) => <EvidenceThumb key={id} specialist="website" id={id} />)}
            </div>
          )}
        </div>
      </Section>

      {TOPICS.map((topic) => {
        const items = site.findings.filter((f) => topic.fields.includes(f.field))
        if (!items.length && !topic.missing) return null
        return (
          <Section key={topic.id} id={topic.id} title={topic.title}>
            {items.length ? (
              <Findings items={items} />
            ) : (
              <Empty title={topic.missing}>The merchant may still publish them on a page that was not checked.</Empty>
            )}
          </Section>
        )
      })}

      {rest.length > 0 && (
        <Section title="Product details on the site">
          <Findings items={rest} />
        </Section>
      )}

      <Section title="Pages checked">
        <VisitTable visits={site.visits} specialist="website" />
      </Section>
    </div>
  )
}

function Findings({ items }: { items: PolicyFinding[] }) {
  // One sentence can yield several fields. Show it once, with every field it supports.
  const rows = new Map<string, PolicyFinding & { fields: string[] }>()
  for (const f of items) {
    const key = [f.side, f.scope, f.evidence_id, f.excerpt].join('|')
    const row = rows.get(key)
    if (row) row.fields.push(f.field)
    else rows.set(key, { ...f, fields: [f.field] })
  }
  return (
    <ul className="divide-y divide-line rounded-md border">
      {[...rows.values()].map((f, i) => (
        <li key={i} className="grid items-start gap-x-4 gap-y-1 px-3.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
          <span className="font-medium">{[...new Set(f.fields)].map(fieldLabel).join(', ')}</span>
          <span className="min-w-0 break-words">
            <q>{f.excerpt}</q>
            <span className="block text-xs text-ink-3">
              {f.side === 'destination' ? `Checkout side, ${scopeLabel(f.scope).toLowerCase()}` : scopeLabel(f.scope)}
            </span>
          </span>
          <span><EvidenceRef specialist="website" id={f.evidence_id} /></span>
        </li>
      ))}
    </ul>
  )
}

export function VisitTable({ visits, specialist }: { visits: Visit[]; specialist: 'website' | 'pricing' }) {
  if (!visits.length) return <Empty title="No page visits were recorded" />
  return (
    <ul className="divide-y divide-line rounded-md border">
      {visits.map((visit, i) => {
        const redirected = (visit.hops?.length ?? 0) > 1
        const ok = visit.outcome === 'observed' || visit.outcome === 'received'
        return (
          <li key={i} className="grid items-start gap-x-4 gap-y-1 px-3.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
            <span className="font-medium">{scopeLabel(visit.purpose)}</span>
            <span className="min-w-0">
              <SourceLink url={visit.final_url ?? visit.target} />
              <span className={ok ? 'block text-xs text-ink-3' : 'block text-xs text-amber'}>
                {outcomeLabel(visit.outcome ?? 'unknown')}
                {redirected && `, after ${visit.hops!.length - 1} redirect${visit.hops!.length > 2 ? 's' : ''} from ${hostOf(visit.hops![0].url)}`}
                {visit.stopped_before && `. Stopped before ${hostOf(visit.stopped_before)}`}
              </span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {(visit.evidence_ids ?? []).map((id) => <EvidenceRef key={id} specialist={specialist} id={id} />)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

import { ChevronDown } from 'lucide-react'
import type { PolicyFinding, Visit } from '@/api/types'
import { Empty, Notice, Section, Tag } from '@/components/ui/misc'
import { hostOf, plural } from '@/lib/format'
import { readableGaps } from '@/lib/gaps'
import { COMPARISON_LABEL, explainGap, fieldLabel, handoffLabel, outcomeLabel, scopeLabel } from '@/lib/labels'
import { TOPICS, topicFor } from '@/lib/topics'
import { WithContents } from './Contents'
import { useReport } from './context'
import { EvidenceRef, EvidenceThumb } from './EvidenceRef'
import { SourceLink } from './EvidenceViewer'
import { opposingTerms, Receipts } from './Receipts'
import { Unavailable } from './Unavailable'

export function Website() {
  const { run, result } = useReport()
  const site = result.website
  if (!site) return <Unavailable name="website" />

  const all = passages(site.findings)
  const topics = TOPICS.map((t) => ({ ...t, items: all.filter((f) => f.topic === t.id) }))
  const found = topics.filter((t) => t.items.length)
  const absent = topics.filter((t) => !t.items.length && t.expected)
  const rest = all.filter((f) => f.topic === 'product-details')
  const read = site.visits.some((v) => v.outcome === 'observed' || (v.evidence_ids?.length ?? 0) > 0)
  const incomplete = run.progress.website?.state !== 'completed'

  return (
    <WithContents
      items={[
        ...(read ? [{ id: 'compared', label: 'Storefront and checkout' }] : []),
        ...found.map((t) => ({ id: t.id, label: t.title, count: t.items.length })),
        ...(rest.length ? [{ id: 'product-details', label: 'Product details', count: rest.length }] : []),
        { id: 'pages', label: 'Pages checked', count: site.visits.length },
      ]}
    >
      {(incomplete || site.gaps.length > 0) && (
        <Notice tone="amber" title="The website check is incomplete">
          {site.gaps.length ? (
            <ul>{readableGaps(site.gaps).map((gap) => <li key={gap}>{gap}</li>)}</ul>
          ) : (
            explainGap(run.progress.website?.detail || 'Some pages could not be checked.')
          )}
        </Notice>
      )}

      {read && <Section id="compared" title="Storefront and checkout compared">
        {site.comparison.outcome === 'possible-conflict' && opposingTerms(site.findings) && (
          <div className="mb-4"><Receipts findings={site.findings} /></div>
        )}
        <div className="grid gap-5 rounded-lg border p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto]">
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
      </Section>}

      {found.map(({ id, title, items }) => (
        <Section key={id} id={id} title={title}><Findings items={items} /></Section>
      ))}

      {read && absent.length > 0 && (
        <Empty title="Nothing captured for these topics">
          <ul className="mb-2 list-disc pl-5 text-ink">{absent.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
          The merchant may still publish them on a page that was not checked.
        </Empty>
      )}

      {rest.length > 0 && (
        <Section id="product-details" title="Product details on the site">
          <Findings items={rest} />
        </Section>
      )}

      <Section id="pages" title="Pages checked">
        <VisitTable visits={site.visits} specialist="website" />
      </Section>
    </WithContents>
  )
}

interface Passage extends PolicyFinding {
  topic: string
  fields: string[]
  /** Every page the same words appeared on, with the screenshot of each. */
  places: { scope: string; evidence_id: string }[]
}

/** Each passage once, under the first subject that claims it, however many pages repeat it. */
function passages(findings: PolicyFinding[]): Passage[] {
  const order = [...TOPICS.map((t) => t.id), 'product-details']
  const ranked = [...findings].sort((a, b) => order.indexOf(topicFor(a.field)) - order.indexOf(topicFor(b.field)))
  const rows = new Map<string, Passage>()
  for (const f of ranked) {
    const key = `${f.side}|${f.excerpt}`
    const row = rows.get(key) ?? { ...f, topic: topicFor(f.field), fields: [], places: [] }
    rows.set(key, row)
    if (!row.fields.includes(f.field)) row.fields.push(f.field)
    if (!row.places.some((p) => p.evidence_id === f.evidence_id)) row.places.push({ scope: f.scope, evidence_id: f.evidence_id })
  }
  return [...rows.values()]
}

const SHOWN = 4

function Findings({ items }: { items: Passage[] }) {
  // Passages the backend recognised come first. Unsorted page text follows, folded away when there is a lot.
  const named = items.filter((f) => f.fields.some((x) => !x.endsWith('_excerpt')))
  const plain = items.filter((f) => !named.includes(f))
  const room = Math.max(SHOWN - named.length, 0)
  const fold = plain.length - room > 1 ? room : plain.length
  const more = plain.slice(fold)
  return (
    <div className="divide-y divide-line rounded-md border">
      <ul className="divide-y divide-line">{[...named, ...plain.slice(0, fold)].map((f) => <PassageRow key={f.side + f.excerpt} passage={f} />)}</ul>
      {more.length > 0 && (
        <details className="group">
          <summary className="flex list-none items-center gap-1.5 px-3.5 py-2.5 font-semibold text-ink-2 hover:bg-canvas hover:text-ink">
            <ChevronDown aria-hidden className="size-4 -rotate-90 transition-transform group-open:rotate-0" />
            {plural(more.length, 'more passage')} from these pages
          </summary>
          <ul className="divide-y divide-line border-t">{more.map((f) => <PassageRow key={f.side + f.excerpt} passage={f} />)}</ul>
        </details>
      )}
    </div>
  )
}

function PassageRow({ passage: f }: { passage: Passage }) {
  const named = f.fields.filter((x) => !x.endsWith('_excerpt'))
  const where = [...new Set(f.places.map((p) => scopeLabel(p.scope)))].join(', ')
  return (
    <li className="grid items-start gap-x-4 gap-y-1 px-3.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
      <span className={named.length ? 'font-medium' : 'text-ink-2'}>{(named.length ? named : f.fields.slice(0, 1)).map(fieldLabel).join(', ')}</span>
      <span className="min-w-0 break-words">
        <q>{f.excerpt}</q>
        <span className="block text-xs text-ink-3">{f.side === 'destination' ? `Checkout side, ${where.toLowerCase()}` : where}</span>
      </span>
      <span className="flex flex-wrap gap-1.5 sm:max-w-42 sm:justify-end">{f.places.map((p) => <EvidenceRef key={p.evidence_id} specialist="website" id={p.evidence_id} />)}</span>
    </li>
  )
}

export function VisitTable({ visits, specialist }: { visits: Visit[]; specialist: 'website' | 'pricing' }) {
  const { run } = useReport()
  const own = hostOf(run.request.storefront_url)
  if (!visits.length) return <Empty title="No page visits were recorded" />
  return (
    <ul className="divide-y divide-line rounded-md border">
      {visits.map((visit, i) => {
        const redirected = (visit.hops?.length ?? 0) > 1
        const ok = ['observed', 'received', 'excerpt-limit'].includes(visit.outcome ?? '')
        return (
          <li key={i} className="grid items-start gap-x-4 gap-y-1 px-3.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
            <span className="font-medium">{specialist === 'pricing' && hostOf(visit.target) !== own ? 'Other seller' : scopeLabel(visit.purpose)}</span>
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

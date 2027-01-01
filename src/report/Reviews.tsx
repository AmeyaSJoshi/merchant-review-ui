import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import type { ReviewRecord, ReviewReport, Specialist } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Empty, Notice, Section, Tag } from '@/components/ui/misc'
import { formatDate, hostOf, plural } from '@/lib/format'
import { onlyMerchantChosen } from '@/lib/evidence'
import { readableGaps, uncodedGaps } from '@/lib/gaps'
import { categoryLabel, humanize, kindLabel, NOT_COMPLAINTS, outcomeLabel, RESOLUTION_LABEL, reviewGroup, type ReviewGroup } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { Marked } from './Marked'
import { useReport } from './context'
import { EvidenceRef, EvidenceThumb } from './EvidenceRef'
import { SourceLink } from './EvidenceViewer'
import { Unavailable } from './Unavailable'

type Indexed = { record: ReviewRecord; index: number }

const GROUPS: { id: ReviewGroup; title: string; note: string }[] = [
  { id: 'independent', title: 'Independent reviews', note: 'Written on sites the merchant does not run.' },
  { id: 'merchant', title: 'Published by the merchant', note: 'Testimonials and reviews on the merchant’s own site. The merchant may have chosen which ones to show.' },
  { id: 'product', title: 'Product reviews', note: 'About the item, not about how this merchant handles orders or refunds.' },
  { id: 'other', title: 'Other sources', note: 'The type of source could not be settled. Weigh these with care.' },
]

export function Reviews() {
  const { run, result } = useReport()
  const main = result.reviews
  if (!main && !result.seller_reviews && !result.approved_images) return <Unavailable name="reviews" />
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
      {main ? (
        <Report report={main} specialist="reviews" state={run.progress.reviews?.state} />
      ) : (
        <Unavailable name="reviews" />
      )}
      {result.seller_reviews && (
        <Section title="Reviews of the checkout seller">
          <p className="-mt-2 mb-4 text-ink-2">A separate business handles checkout. These accounts are about that business and are not counted above.</p>
          <Report report={result.seller_reviews} specialist="seller" state={run.progress.seller?.state} nested />
        </Section>
      )}
      {result.approved_images && (
        <Section title="Reviews from supplied images">
          <p className="-mt-2 mb-4 text-ink-2">Read from screenshots an operator provided. They are not counted above.</p>
          <Report report={result.approved_images} specialist="images" state={run.progress.images?.state} nested />
        </Section>
      )}
    </div>
  )
}

function Report({ report, specialist, state, nested }: { report: ReviewReport; specialist: Specialist; state?: string; nested?: boolean }) {
  const { run } = useReport()
  const [category, setCategory] = useState<string | null>(null)
  // A link to one account must not land on a filtered list.
  const { hash } = useLocation()
  useEffect(() => { if (hash.startsWith('#account-')) setCategory(null) }, [hash])
  const records: Indexed[] = report.records.map((record, index) => ({ record, index }))
  const included = records.filter(({ record }) => (record.status ?? 'included') === 'included')
  const general = included.filter(({ record }) => record.sample !== 'targeted')
  const targeted = included.filter(({ record }) => record.sample === 'targeted')
  const left = records.filter(({ record }) => (record.status ?? 'included') !== 'included')
  const matches = ({ record }: Indexed) => !category || record.findings?.some((f) => f.category === category)
  const { written_count, complaint_count } = report.reviews
  const nothing = included.length === 0
  // Praise a merchant picked for its own site cannot show that nobody complained.
  const chosen = onlyMerchantChosen(report)
  const incidents = included.flatMap(({ record }) => record.incidents ?? [])
  const remedies = included.filter(({ record }) => record.findings?.some((f) => f.category === 'resolution'))
  const outcome = (s: string) => incidents.filter((i) => i.status === s).length
  const Sub = nested ? 'h3' : 'h2'

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      {nothing ? (
        <Notice tone="amber" title="Customer experience is unknown">
          No written customer accounts were verified. This is missing information, not an absence of complaints.
          <ul className="mt-2">
            {readableGaps(report.attempts.length ? uncodedGaps(report.gaps) : report.gaps).map((gap) => <li key={gap}>{gap}</li>)}
          </ul>
        </Notice>
      ) : (
        <>
          <dl className="grid divide-line overflow-hidden rounded-lg border max-sm:divide-y sm:grid-cols-3 sm:divide-x">
            <Count label="Written accounts read" value={written_count} note={report.summary.date_range.length ? dateRange(report.summary.date_range) : 'Undated'} />
            <Count
              label="Accounts with a complaint"
              value={chosen && complaint_count === 0 ? null : complaint_count}
              unknown={chosen ? 'The merchant published all of these and may leave complaints out.' : undefined}
              note={complaint_count === 0 ? 'None found in this small sample. Others may exist.' : 'Unverified customer statements'}
            />
            <div className="bg-white px-5 py-4">
              <dt className="text-ink-2">What customers say happened</dt>
              <dd className="mt-1 grid gap-0.5">
                {incidents.length ? (
                  (['unresolved', 'resolved', 'unknown'] as const).filter(outcome).map((s) => (
                    <span key={s}><strong className="tabular font-semibold">{outcome(s)}</strong> {RESOLUTION_LABEL[s].toLowerCase()}</span>
                  ))
                ) : (
                  <span className="text-ink-2">No incident was identified</span>
                )}
                {remedies.length > 0 && <span><strong className="tabular font-semibold">{remedies.length}</strong> describe a problem put right</span>}
              </dd>
            </div>
          </dl>
          <p className="-mt-7 text-xs text-ink-3">
            A small sample of public accounts. It says nothing about how common these experiences are.
            {state && state !== 'completed' && ' The review check did not finish.'}
          </p>
          <Categories report={report} selected={category} onSelect={setCategory} heading={Sub} />
        </>
      )}

      {!nothing && GROUPS.map((group) => {
        const items = general.filter(({ record }) => reviewGroup(record.kind) === group.id)
        if (!items.length) {
          return group.id === 'independent' ? (
            <div key={group.id}>
              <Sub className="mb-3 text-lg">{group.title}</Sub>
              <Empty title="No independent reviews were verified">Accounts below come from other kinds of source and cannot stand in for them.</Empty>
            </div>
          ) : null
        }
        const shown = items.filter(matches)
        return (
          <div key={group.id} data-testid={`reviews-${group.id}`}>
            <Sub className="text-lg">{group.title}</Sub>
            <p className="mb-3 text-ink-2">{group.note}</p>
            {shown.length ? <List items={shown} specialist={specialist} report={report} /> : <p className="text-ink-3">None in this category.</p>}
          </div>
        )
      })}

      {targeted.length > 0 && (
        <div>
          <Sub className="text-lg">Found by searching for a specific problem</Sub>
          <p className="mb-3 text-ink-2">Left out of the counts above, because a search for complaints always finds complaints.</p>
          <List items={targeted.filter(matches)} specialist={specialist} report={report} />
        </div>
      )}

      {left.length > 0 && (
        <details className="group">
          <summary className="flex w-fit list-none items-center gap-1.5 font-semibold text-ink-2 hover:text-ink">
            <ChevronDown aria-hidden className="size-4 -rotate-90 transition-transform group-open:rotate-0" />
            {plural(left.length, 'account')} not counted
          </summary>
          <div className="mt-3"><List items={left} specialist={specialist} report={report} /></div>
        </details>
      )}

      <div>
        <Sub className="mb-3 text-lg">Sources checked</Sub>
        {report.attempts.length ? (
          <ul className="divide-y divide-line rounded-md border">
            {report.attempts.map((attempt, i) => (
              <li key={i} className="grid gap-x-4 px-3.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)]">
                <span className="font-medium">{attempt.via === 'linked' && hostOf(attempt.url) === hostOf(run.request.storefront_url) ? 'Page on the merchant’s site' : explainSource(attempt.via)}</span>
                <span>{attempt.via === 'mangrove' ? <span className="text-ink-3">Searched by merchant address</span> : attempt.url ? <SourceLink url={attempt.url} /> : <span className="text-ink-3">No page</span>}</span>
                <span className="text-ink-2">
                  {outcomeLabel(attempt.status ?? 'unknown')}
                  {attempt.kind && attempt.kind !== 'unknown' && <span className="block text-xs text-ink-3">{kindLabel(attempt.kind)}</span>}
                  {attempt.identity === 'uncertain' && <span className="block text-xs text-amber">May be a different business</span>}
                  {Boolean(attempt.incomplete) && <span className="block text-xs text-amber">{plural(attempt.incomplete!, 'account')} cut off and not used</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">No sources were recorded.</p>
        )}
      </div>
    </div>
  )
}

const explainSource = (via: string) =>
  ({ storefront: 'Storefront', linked: 'Linked review site', search: 'Web search', 'web-search': 'Web search', 'search-lead': 'Search result', manual: 'Supplied link', 'manual-url': 'Supplied link', mangrove: 'Mangrove reviews' })[via] ?? humanize(via)

const dateRange = (range: string[]) => {
  const [from, to] = [range[0], range[range.length - 1]]
  return from === to ? `Dated ${formatDate(from)}` : `Dated ${formatDate(from)} to ${formatDate(to)}`
}

function Count({ label, value, note, unknown = 'Unknown, not zero' }: { label: string; value: number | null; note: string; unknown?: string }) {
  return (
    <div className="bg-white px-5 py-4">
      <dt className="text-ink-2">{label}</dt>
      <dd>
        <span className={value === null ? 'my-1 block py-1 font-display text-xl text-ink-2' : 'tabular my-1 block font-display text-2xl font-semibold'}>{value ?? 'Not established'}</span>
        <span className="text-xs text-ink-2">{value === null ? unknown : note}</span>
      </dd>
    </div>
  )
}

function Categories({ report, selected, onSelect, heading: Heading }: { report: ReviewReport; selected: string | null; onSelect: (c: string | null) => void; heading: 'h2' | 'h3' }) {
  const entries = Object.entries(report.summary.category_counts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  if (!entries.length) return null
  const max = Math.max(...entries.map(([, n]) => n))
  const complaints = entries.filter(([c]) => !NOT_COMPLAINTS.has(c))
  const good = entries.filter(([c]) => NOT_COMPLAINTS.has(c))
  const bars = (list: [string, number][], tone: string) => (
    <ul className="grid gap-0.5">
      {list.map(([category, count]) => (
        <li key={category}>
          <button
            type="button"
            aria-pressed={selected === category}
            onClick={() => onSelect(selected === category ? null : category)}
            className="grid w-full grid-cols-[minmax(0,10rem)_minmax(0,1fr)_4.75rem_1.5rem] items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-canvas aria-pressed:bg-accent-soft"
          >
            <span className="truncate">{categoryLabel(category)}</span>
            <span className="h-2.5"><span className={cn('block h-full rounded-r-[4px]', tone)} style={{ width: `${(count / max) * 100}%` }} /></span>
            <span>{report.summary.recurring.includes(category) && <Tag tone="amber">Recurring</Tag>}</span>
            <span className="tabular text-right font-semibold">{count}</span>
          </button>
        </li>
      ))}
    </ul>
  )
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <Heading className="text-lg">What the accounts mention</Heading>
        {selected ? (
          <Button size="sm" variant="ghost" onClick={() => onSelect(null)}>Show all accounts</Button>
        ) : (
          <span className="text-xs text-ink-3">Select a category to filter the accounts</span>
        )}
      </div>
      <div className="grid gap-6 rounded-lg border p-3 sm:p-4 md:grid-cols-2">
        <div>
          <h4 className="mb-1 px-2 text-ink-2">Complaints</h4>
          {complaints.length ? bars(complaints, 'bg-ink-2') : <p className="px-2 text-ink-2">{onlyMerchantChosen(report) ? 'None in what the merchant chose to publish.' : 'None identified in this sample.'}</p>}
        </div>
        <div>
          <h4 className="mb-1 px-2 text-ink-2">Positive and resolved</h4>
          {good.length ? bars(good, 'bg-line-2') : <p className="px-2 text-ink-2">None identified in this sample.</p>}
        </div>
      </div>
    </div>
  )
}

const EXCLUDED: Record<string, string> = {
  duplicate: 'Duplicate of an account already counted',
  'possible-duplicate': 'Possibly a duplicate',
  'out-of-scope': 'Not about this merchant',
}

function List({ items, specialist, report }: { items: Indexed[]; specialist: Specialist; report: ReviewReport }) {
  return (
    <ul className="divide-y divide-line rounded-md border">
      {items.map((item) => <Account key={item.index} {...item} specialist={specialist} report={report} />)}
    </ul>
  )
}

function Account({ record, index, specialist, report }: Indexed & { specialist: Specialist; report: ReviewReport }) {
  const id = `account-${specialist}-${index}`
  const { hash, key } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => { if (hash === `#${id}`) setOpen(true) }, [hash, key, id])
  const proof = report.evidence[record.evidence_id]
  const categories = [...new Set((record.findings ?? []).map((f) => f.category))]
  const excluded = EXCLUDED[record.status ?? '']
  return (
    <li id={id} className="scroll-mt-20">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-start gap-3 px-3.5 py-3 text-left hover:bg-canvas"
      >
        <ChevronDown aria-hidden className={cn('mt-0.5 size-4 shrink-0 text-ink-3 transition-transform', !open && '-rotate-90')} />
        <span className="min-w-0 flex-1">
          <span className={cn('block break-words whitespace-pre-line', !open && 'line-clamp-2')}><Marked text={record.body} quotes={(record.findings ?? []).map((f) => f.quote)} /></span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
            <span>{record.posted ? formatDate(record.posted) : (record.date_label ?? 'Undated')}</span>
            {record.rating != null && <span>Rated {record.rating} out of 5</span>}
            {excluded && <span>{excluded}</span>}
            {categories.map((c) => <Tag key={c}>{categoryLabel(c)}</Tag>)}
            {record.resolution && record.resolution !== 'not-applicable' && (
              <Tag tone={record.resolution === 'unresolved' || record.resolution === 'mixed' ? 'amber' : 'neutral'}>{RESOLUTION_LABEL[record.resolution]}</Tag>
            )}
          </span>
        </span>
      </button>
      {open && (
        <div className="flex flex-wrap gap-x-6 gap-y-4 pr-3.5 pb-4 pl-10.5">
          <EvidenceThumb specialist={specialist} id={record.evidence_id} record={index} className="w-48" />
          <dl className="grid min-w-0 flex-1 basis-64 content-start gap-2.5 [&_dt]:text-xs [&_dt]:text-ink-3">
            <div>
              <dt>Source</dt>
              <dd>
                <SourceLink url={proof?.final_url ?? proof?.source_url}>{hostOf(proof?.final_url ?? proof?.source_url) ?? undefined}</SourceLink>
                <span className="block text-ink-2">{kindLabel(record.kind)}</span>
              </dd>
            </div>
            {(record.incidents ?? []).map((incident, i) => (
              <div key={i}>
                <dt>{categoryLabel(incident.category)}</dt>
                <dd>
                  <q className="break-words">{incident.quote}</q>
                  <span className="block text-ink-2">
                    {RESOLUTION_LABEL[incident.status]}{incident.remedy && `: ${incident.remedy}`}
                    {incident.support === 'model' && '. Classified by a language model.'}
                  </span>
                </dd>
              </div>
            ))}
            {record.response && <div><dt>Merchant’s reply</dt><dd className="break-words whitespace-pre-line">{record.response}</dd></div>}
            {record.origin === 'local-ocr' && <div><dt>Text recognition</dt><dd className="text-ink-2">Read from an image. Check the wording against the screenshot.</dd></div>}
            {(record.disagreements?.length ?? 0) > 0 && <div><dt>Methods disagreed</dt><dd className="break-words text-ink-2">{record.disagreements!.map(categoryLabel).join(', ')}</dd></div>}
            <div><dt>Evidence</dt><dd><EvidenceRef specialist={specialist} id={record.evidence_id} record={index} /></dd></div>
          </dl>
        </div>
      )}
    </li>
  )
}

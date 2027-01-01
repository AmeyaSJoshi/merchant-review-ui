import { ArrowRight, Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Relationship } from '@/api/types'
import { Inspector, inspectorFor } from '@/components/Inspector'
import { Status } from '@/components/Status'
import { Button } from '@/components/ui/button'
import { Empty, Section, Tag } from '@/components/ui/misc'
import { citedRecord } from '@/lib/evidence'
import { formatDate, hostOf, plural } from '@/lib/format'
import { headline } from '@/lib/headline'
import { keyTerms } from '@/lib/keyTerms'
import { BASIS_LABEL, COMPARISON_LABEL, fieldLabel, handoffLabel, scopeLabel, specialistLabel } from '@/lib/labels'
import { missingInformation } from '@/lib/missing'
import { cn } from '@/lib/utils'
import { useReport } from './context'
import { EvidenceRef, EvidenceThumb } from './EvidenceRef'
import { SourceLink } from './EvidenceViewer'
import { opposingTerms, Receipts } from './Receipts'

export function Overview() {
  const { run, result } = useReport()
  const lead = result.synthesis?.lead
  const ordered = [...result.relationships].sort((a, b) => Number(b.code === lead) - Number(a.code === lead))
  const contradictions = ordered.filter((f) => f.basis === 'potential-contradiction')
  const others = ordered.filter((f) => f.basis !== 'potential-contradiction')
  const comparison = result.website?.comparison
  const unlisted = comparison?.outcome === 'possible-conflict' && contradictions.length === 0
  const missing = missingInformation(run)
  const reviewConflicts = (result.reviews?.records ?? []).filter((r) => r.disagreements?.length)

  // The backend opens its summary with a finding. Show that part larger, word for word.
  const split = ordered.find((f) => f.explanation && result.executive_summary.startsWith(f.explanation))?.explanation.length ?? 0

  // With nothing to compare, the gaps are the main content rather than a side note.
  const bare = ordered.length === 0 && !unlisted && reviewConflicts.length === 0
  const gaps = (
    <>
        <Section id="missing" title="Missing information">
          {missing.length ? (
            <dl className="grid gap-3">
              {missing.map((group) => (
                <div key={group.key}>
                  <dt className="font-semibold">{group.label}</dt>
                  {group.items.map((item) => <dd key={item} className="mt-0.5 break-words text-ink-2">{item}</dd>)}
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-ink-2">The specialists reported no gaps. The limits below still apply.</p>
          )}
        </Section>
        <Section id="limits" title="Limits of this report">
          <ul className="grid gap-2 text-ink-2">
            {result.limitations
              .filter((text) => !/^(website|pricing|reviews|seller|images): /.test(text))
              .map((text) => <li key={text} className="break-words">{text}</li>)}
          </ul>
        </Section>
    </>
  )

  return (
    <div>
      <Section title="Executive summary">
        {split > 0 && <p className="mb-3 max-w-[40ch] font-display text-xl break-words sm:max-w-[52ch]">{result.executive_summary.slice(0, split)}</p>}
        <p className="max-w-[78ch] text-base break-words text-ink-2"><Cited text={result.executive_summary.slice(split).trim()} /></p>
      </Section>
      <Checks />
    <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="grid min-w-0 content-start gap-12">
        <KeyTerms />
        {bare ? (
          <Section title="Findings across sources">
            <Empty title="No contradiction or other finding was established">
              {comparison?.outcome === 'consistent'
                ? 'The return terms on the storefront and at checkout agree for the item compared. Other terms were not compared.'
                : 'There was not enough evidence to compare the sources. A problem may still exist.'}
            </Empty>
          </Section>
        ) : (
          <>
        <Section title="Contradictions between sources" aside={contradictions.length ? plural(contradictions.length, 'found', 'found') : undefined}>
          <div className="grid gap-4">
            {contradictions.map((f) => <Finding key={f.code} finding={f} />)}
            {unlisted && (
              <article className="rounded-lg border border-line-2 p-4 sm:p-6">
                <h3>{COMPARISON_LABEL['possible-conflict']}</h3>
                <p className="mt-1">{comparison.reason}</p>
                <div className="mt-4"><Receipts findings={result.website?.findings ?? []} /></div>
                <div className="mt-3 flex flex-wrap gap-3">
                  {comparison.evidence_ids.map((id) => <EvidenceThumb key={id} specialist="website" id={id} />)}
                </div>
              </article>
            )}
            {contradictions.length === 0 && !unlisted && (
              <Empty title="No contradiction was established">
                {comparison?.outcome === 'consistent'
                  ? 'The return terms on the storefront and at checkout agree for the item compared. Other terms were not compared.'
                  : 'The sources could not be compared fully, so a contradiction may still exist.'}
              </Empty>
            )}
            {reviewConflicts.length > 0 && (
              <p className="text-ink-2">
                {plural(reviewConflicts.length, 'customer account was', 'customer accounts were')} read differently by
                two methods.{' '}
                <Link className="link" to={{ pathname: '../reviews' }} relative="path">Review the accounts</Link>
              </p>
            )}
          </div>
        </Section>

        <Section title="Other findings">
          {others.length ? (
            <div className="grid gap-4">{others.map((f) => <Finding key={f.code} finding={f} />)}</div>
          ) : (
            <Empty title="No other cross-source findings">
              The evidence collected did not support one. This is not a sign that the merchant is free of problems.
            </Empty>
          )}
        </Section>
          </>
        )}
        {bare && gaps}
      </div>

      <aside className="grid min-w-0 content-start gap-10 md:max-lg:grid-cols-2">
        <Identity />
        <Questions />
        {!bare && gaps}
      </aside>
    </div>
    </div>
  )
}

const TAB: Record<string, string> = { website: 'website', pricing: 'pricing', reviews: 'reviews', seller: 'reviews', images: 'reviews' }

const SOFT = { website: 'bg-website-soft', pricing: 'bg-pricing-soft', reviews: 'bg-reviews-soft' }

/** What each specialist established, and the way in to its section. */
function Checks() {
  const { run, result } = useReport()
  const count = (key: string) => Object.values(result.evidence).filter((e) => e.specialist === key).length
  return (
    <div className="mt-8">
      <ul className="grid gap-4 md:grid-flow-col md:auto-cols-fr">
        {Object.entries(run.progress).map(([key, progress]) => {
          const state = progress.state ?? 'queued'
          const kind = inspectorFor(key)
          const { value, note } = headline(run, key)
          const reported = state === 'completed' || state === 'partial'
          return (
            <li key={key} className={cn('group relative flex flex-col rounded-lg p-5', reported ? SOFT[kind] : 'bg-canvas')}>
              <div className="mb-5 flex items-start justify-between gap-3">
                <Inspector kind={kind} state={state} className="size-14" />
                <Status state={state} />
              </div>
              <h3>
                <Link to={{ pathname: `../${TAB[key] ?? 'summary'}` }} relative="path" className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent">
                  {specialistLabel(key)}
                </Link>
              </h3>
              <p className="mt-1 font-display text-xl font-semibold break-words">{value}</p>
              <p className="mt-1 break-words text-ink-2">{note}</p>
              <p className="mt-auto flex items-center justify-between pt-5 text-xs text-ink-2">
                {count(key) ? plural(count(key), 'screenshot') : 'No screenshots'}
                <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
              </p>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-xs text-ink-3">“Completed” means the check finished. It is not an approval.</p>
    </div>
  )
}

function Finding({ finding }: { finding: Relationship }) {
  const { result } = useReport()
  const contradiction = finding.basis === 'potential-contradiction'
  // For terms, show the merchant's own words from each side.
  const quoted = contradiction
    ? (result.website?.findings ?? []).filter(
        (f) =>
          ['return_days', 'final_sale', 'returns_denied', 'refunds_denied', 'restocking_fee', 'refund_time'].includes(f.field) &&
          finding.evidence_ids.some((id) => result.evidence[id]?.specialist === 'website' && result.evidence[id].local_id === f.evidence_id),
      )
    : []
  const keys = [...new Set([...finding.evidence_ids, ...(finding.counterevidence ?? [])])]
  const citations = finding.citations ?? []

  return (
    <article id={`finding-${finding.code}`} className="scroll-mt-20 rounded-lg border border-line-2 p-4 sm:p-6" data-testid={`finding-${finding.code}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-base sm:text-lg">{finding.title}</h3>
        <Tag tone={contradiction ? 'amber' : 'neutral'}>{BASIS_LABEL[finding.basis] ?? finding.basis}</Tag>
      </div>
      <p className="mt-1 max-w-[72ch] break-words">{finding.explanation}</p>

      {opposingTerms(quoted) && <div className="mt-4"><Receipts findings={quoted} /></div>}

      {citations.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-md bg-canvas px-3.5">
          {citations.map((c) => {
            const cited = citedRecord(result, c.evidence_id, c.review_id)
            return (
              <li key={c.evidence_id + c.review_id + c.role} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <q className="min-w-0 flex-1 basis-52 break-words">{c.quote}</q>
                <span className="text-xs text-ink-3">
                  {c.role === 'counter' ? 'Points the other way' : 'Customer account'}
                  {cited?.record.posted && `, ${formatDate(cited.record.posted)}`}
                </span>
                <EvidenceRef entryKey={c.evidence_id} record={cited?.index} />
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-3">
        {keys.map((key) => <EvidenceThumb key={key} entryKey={key} />)}
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 border-t pt-3 sm:grid-cols-3 [&_dd]:break-words [&_dd]:text-ink-2 [&_dt]:font-semibold">
        <div><dt>Why it matters</dt><dd>{finding.relevance}</dd></div>
        <div><dt>What it does not show</dt><dd>{finding.limitation}</dd></div>
        <div><dt>Ask the merchant</dt><dd>{finding.question}</dd></div>
      </dl>
    </article>
  )
}

function Identity() {
  const { run, result } = useReport()
  const site = result.website
  const row = (label: string, value: React.ReactNode) => (
    <div>
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  )
  return (
    <Section id="merchant" title="Merchant identity">
      <dl className="grid gap-3">
        {row('Seller named on the site', result.seller ?? <span className="text-ink-2">Not confirmed on the pages checked</span>)}
        {row('Storefront', <SourceLink url={run.request.storefront_url}>{hostOf(run.request.storefront_url) ?? undefined}</SourceLink>)}
        {row(
          'Checkout destination',
          result.checkout ? (
            <>
              <SourceLink url={result.checkout}>{hostOf(result.checkout) ?? undefined}</SourceLink>
              {site && <span className="block text-ink-2">{handoffLabel(site.handoff)}</span>}
            </>
          ) : (
            <span className="text-ink-2">Not found</span>
          ),
        )}
        {run.request.location && row('Location supplied', run.request.location)}
        {result.identity_basis.length > 0 &&
          row(
            'Basis for the match',
            <ul className="grid gap-0.5 text-ink-2">
              {result.identity_basis.map((b) => <li key={b}>{signals(b)}</li>)}
            </ul>,
          )}
      </dl>
    </Section>
  )
}

const SIGNALS: Record<string, string> = {
  'storefront-domain': 'same domain',
  'name-in-heading': 'name in the page heading',
  'official-site-linked': 'links to the official site',
  location: 'same location',
}
function signals(text: string) {
  const parts = text.split(', ')
  if (!parts.every((p) => p in SIGNALS)) return text
  return `Listing matched on ${parts.map((p) => SIGNALS[p]).join(', ')}`
}

function Questions() {
  const { result } = useReport()
  const [copied, setCopied] = useState(false)
  if (!result.questions.length) return null
  return (
    <Section
      id="questions"
      title="Follow-up questions"
      aside={
        <Button
          size="sm"
          variant="ghost"
          className="-my-1"
          onClick={async () => {
            await navigator.clipboard.writeText(result.questions.map((q) => `- ${q}`).join('\n'))
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </Button>
      }
    >
      <ul className="grid gap-2">
        {result.questions.map((q) => (
          <li key={q} className="border-l-2 border-line-2 pl-3 break-words">{q}</li>
        ))}
      </ul>
    </Section>
  )
}

/** The merchant's own words on the subjects analysts ask about first. */
function KeyTerms() {
  const { result } = useReport()
  const terms = keyTerms(result.website?.findings ?? [])
  if (!terms.length || result.relationships.length) return null
  return (
    <Section title="What the merchant’s site says" aside={<Link className="link" to={{ pathname: '../website' }} relative="path">All passages</Link>}>
      <ul className="divide-y divide-line rounded-md border">
        {terms.map((f) => (
          <li key={f.field} className="grid items-start gap-x-4 gap-y-1 px-3.5 py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
            <span className="font-semibold">{fieldLabel(f.field)}</span>
            <span className="min-w-0 break-words">
              <q className="line-clamp-4">{f.excerpt}</q>
              <span className="block text-xs text-ink-3">{scopeLabel(f.scope)}</span>
            </span>
            <span><EvidenceRef specialist="website" id={f.evidence_id} /></span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

const PREFIX: Record<string, 'website' | 'pricing'> = { web: 'website', price: 'pricing' }

/** The summary word for word, with IDs such as [web-03-1] opening their screenshot. */
function Cited({ text }: { text: string }) {
  const { keyFor } = useReport()
  return text.split(/(\[(?:web|price)-[\d-]+\])/).map((part, i) => {
    const id = i % 2 ? part.slice(1, -1) : ''
    const specialist = PREFIX[id.split('-')[0]]
    return specialist && keyFor(specialist, id) ? <EvidenceRef key={i} specialist={specialist} id={id} className="align-middle" /> : part
  })
}

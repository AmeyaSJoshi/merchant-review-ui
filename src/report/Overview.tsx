import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { ProgressState, Relationship } from '@/api/types'
import { Status } from '@/components/Status'
import { Button } from '@/components/ui/button'
import { Empty, Section, Tag } from '@/components/ui/misc'
import { citedRecord } from '@/lib/evidence'
import { formatDate, hostOf, plural } from '@/lib/format'
import { BASIS_LABEL, COMPARISON_LABEL, handoffLabel, specialistLabel } from '@/lib/labels'
import { missingInformation } from '@/lib/missing'
import { useReport } from './context'
import { EvidenceRef, EvidenceThumb } from './EvidenceRef'
import { SourceLink } from './EvidenceViewer'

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

  return (
    <div className="grid gap-x-10 gap-y-9 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="grid min-w-0 content-start gap-9">
        <Section title="Executive summary">
          <p className="max-w-[72ch] text-base break-words">{result.executive_summary}</p>
          <Coverage />
        </Section>

        <Section title="Contradictions between sources" aside={contradictions.length ? plural(contradictions.length, 'found', 'found') : undefined}>
          <div className="grid gap-4">
            {contradictions.map((f) => <Finding key={f.code} finding={f} />)}
            {unlisted && (
              <article className="rounded-lg border p-4">
                <h3>{COMPARISON_LABEL['possible-conflict']}</h3>
                <p className="mt-1">{comparison.reason}</p>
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
      </div>

      <aside className="grid min-w-0 content-start gap-8 max-xl:gap-9 md:max-xl:grid-cols-2">
        <Identity />
        <Questions />
        <Section title="Missing information">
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
        <Section title="Limits of this report">
          <ul className="grid gap-2 text-ink-2">
            {result.limitations
              .filter((text) => !/^(website|pricing|reviews|seller|images): /.test(text))
              .map((text) => <li key={text} className="break-words">{text}</li>)}
          </ul>
        </Section>
      </aside>
    </div>
  )
}

const TAB: Record<string, string> = { website: 'website', pricing: 'pricing', reviews: 'reviews', seller: 'reviews', images: 'reviews' }

function Coverage() {
  const { run, result } = useReport()
  const count = (key: string) => Object.values(result.evidence).filter((e) => e.specialist === key).length
  return (
    <div className="mt-5">
      <h3 className="mb-2">Evidence coverage</h3>
      <ul className="divide-y divide-line rounded-md border">
        {Object.entries(run.progress).map(([key, progress]) => (
          <li key={key} className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-3.5 py-2 sm:grid-cols-[11rem_9rem_1fr]">
            <Link to={{ pathname: `../${TAB[key] ?? ''}` }} relative="path" className="link font-medium">
              {specialistLabel(key)}
            </Link>
            <Status state={(progress.state ?? 'queued') as ProgressState} />
            <span className="text-ink-2 max-sm:col-span-2">
              {count(key) ? plural(count(key), 'screenshot') : 'No screenshots'}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-3">“Completed” means the check finished. It is not an approval.</p>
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
  const sides = (['storefront', 'destination'] as const).map((side) => ({
    side,
    items: quoted.filter((f) => f.side === side && ['return_days', 'final_sale', 'returns_denied', 'refunds_denied'].includes(f.field)),
  }))
  const keys = [...new Set([...finding.evidence_ids, ...(finding.counterevidence ?? [])])]
  const citations = finding.citations ?? []

  return (
    <article className="rounded-lg border p-4 sm:p-5" data-testid={`finding-${finding.code}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-base">{finding.title}</h3>
        <Tag tone={contradiction ? 'amber' : 'neutral'}>{BASIS_LABEL[finding.basis] ?? finding.basis}</Tag>
      </div>
      <p className="mt-1 max-w-[72ch] break-words">{finding.explanation}</p>

      {sides.every((s) => s.items.length > 0) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {sides.map(({ side, items }) => (
            <div key={side} className="rounded-md bg-canvas px-3.5 py-3">
              <p className="mb-1 text-xs font-semibold text-ink-2">{side === 'storefront' ? 'Storefront says' : 'Checkout says'}</p>
              {items.map((f) => (
                <p key={f.field + f.evidence_id} className="break-words">
                  <q>{f.excerpt}</q> <EvidenceRef specialist="website" id={f.evidence_id} className="ml-1 align-middle" />
                </p>
              ))}
            </div>
          ))}
        </div>
      )}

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
    <Section title="Merchant identity">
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

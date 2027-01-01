import type { ReactNode } from 'react'
import { Section } from '@/components/ui/misc'
import { formatDateTime } from '@/lib/format'
import { humanize, specialistLabel } from '@/lib/labels'
import { useReport } from './context'
import { SourceLink } from './EvidenceViewer'

const METHOD = {
  deterministic: 'Fixed rules, no language model',
  'local-assisted': 'Fixed rules, assisted by a language model on the server',
  fallback: 'Fixed rules, after the language model was unavailable',
}

export function Record() {
  const { run, result } = useReport()
  const { request } = run
  const usage = result.usage
  const links = (urls?: string[]) =>
    urls?.length ? <ul className="grid gap-1">{urls.map((u) => <li key={u}><SourceLink url={u} /></li>)}</ul> : <span className="text-ink-2">None supplied</span>
  const assisted = Boolean(request.competitor_urls?.length || request.review_urls?.length)
  return (
    <div className="grid max-w-4xl gap-12">
      <Section title="What was submitted">
        <Rows
          rows={[
            ['Address', <SourceLink key="a" url={request.public_entry ?? request.storefront_url} />],
            ['Merchant name', request.merchant_name],
            ['Location', request.location ?? <span className="text-ink-2">Not supplied</span>],
            ['Business type', request.business_type && request.business_type !== 'unknown' ? humanize(request.business_type) : 'Not specified'],
            ['Product pages', links(request.product_urls)],
            ['Competitor pages', links(request.competitor_urls)],
            ['Review pages', links(request.review_urls)],
            ['Web search', request.mode === 'replay' ? 'Not used. This run replays synthetic pages.' : request.search ? 'Allowed' : 'Turned off'],
            ...(assisted ? ([['Source selection', 'Manually assisted. An analyst chose some of the sources.']] as [string, ReactNode][]) : []),
          ]}
        />
      </Section>
      <Section title="How it ran">
        <Rows
          rows={[
            ['Investigation ID', <span key="id" className="break-all">{run.run_id}</span>],
            ['Started', formatDateTime(run.created_at)],
            ['Finished', formatDateTime(run.updated_at)],
            ['Method', METHOD[usage?.mode ?? 'deterministic']],
            ...(usage?.documents != null ? ([['Pages opened', String(usage.documents)]] as [string, ReactNode][]) : []),
            ...(usage?.search_calls != null ? ([['Searches', String(usage.search_calls)]] as [string, ReactNode][]) : []),
            ...Object.entries(usage?.specialist_seconds ?? {}).map(([k, s]): [string, ReactNode] => [`${specialistLabel(k)} time`, `${s.toFixed(1)} s`]),
          ]}
        />
      </Section>
      {result.decisions.length > 0 && (
        <Section title="Decisions the investigator made">
          <ul className="grid gap-1.5 text-ink-2">{result.decisions.map((d, i) => <li key={i} className="break-words">{d}</li>)}</ul>
        </Section>
      )}
    </div>
  )
}

const Rows = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="divide-y divide-line rounded-md border">
    {rows.map(([label, value]) => (
      <div key={label} className="grid gap-x-4 px-3.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <dt className="text-ink-3">{label}</dt>
        <dd className="min-w-0 break-words">{value}</dd>
      </div>
    ))}
  </dl>
)

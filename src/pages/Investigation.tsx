import { useQueryClient } from '@tanstack/react-query'
import { ReceiptText, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { describeError, isPending } from '@/api/client'
import { useApi } from '@/api/context'
import { useCancelRun, useRun } from '@/api/queries'
import type { ProgressState, Run } from '@/api/types'
import { Inspector, inspectorFor } from '@/components/Inspector'
import { Status } from '@/components/Status'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Notice, Tag } from '@/components/ui/misc'
import { formatDateTime, formatDuration } from '@/lib/format'
import { displayName } from '@/lib/gaps'
import { explainGap, explainRunError, specialistLabel, STATUS_LABEL } from '@/lib/labels'
import { nextStep } from '@/lib/next'
import { cn } from '@/lib/utils'
import { ReportProvider } from '@/report/context'
import { EvidenceTab } from '@/report/EvidenceTab'
import { EvidenceViewer, SourceLink } from '@/report/EvidenceViewer'
import { FindInReport } from '@/report/FindInReport'
import { Overview } from '@/report/Overview'
import { Pricing } from '@/report/Pricing'
import { Record } from '@/report/Record'
import { Reviews } from '@/report/Reviews'
import { Website } from '@/report/Website'

const TABS = [
  { id: 'summary', label: 'Summary', view: Overview },
  { id: 'website', label: 'Website', view: Website },
  { id: 'pricing', label: 'Pricing', view: Pricing },
  { id: 'reviews', label: 'Customer reviews', view: Reviews },
  { id: 'evidence', label: 'Evidence', view: EvidenceTab },
  { id: 'record', label: 'Run details', view: Record },
]

export function Investigation() {
  const { runId = '', tab } = useParams()
  const api = useApi()
  const query = useRun(runId)
  const client = useQueryClient()
  const run = query.data
  const finished = run && !isPending(run)

  useEffect(() => {
    if (finished) client.invalidateQueries({ queryKey: [api.mode, 'history'] })
  }, [finished, api.mode, client])
  useEffect(() => {
    document.title = run ? `${run.request.merchant_name} | Credio` : 'Credio Merchant Investigations'
    return () => { document.title = 'Credio Merchant Investigations' }
  }, [run])

  if (!run) {
    if (!query.error) {
      return <p role="status" className="wrap pt-10 text-ink-2">Loading investigation</p>
    }
    const { title, body } = describeError(query.error)
    return (
      <div className="wrap pt-10">
        <h1 className="mb-4 text-2xl">Investigation</h1>
        <Notice tone="red" role="alert" title={title} action={<Button size="sm" onClick={() => query.refetch()}>Try again</Button>}>
          {body}
        </Notice>
        <Link to={`/${api.mode}/history`} className="link mt-4 inline-block">Go to history</Link>
      </div>
    )
  }

  return (
    <div>
      <Header run={run} />
      {isPending(run) ? (
        <ProgressView run={run} error={query.error} />
      ) : run.result ? (
        <ReportView run={run} tab={tab} />
      ) : (
        <Stopped run={run} />
      )}
    </div>
  )
}

function Header({ run }: { run: Run }) {
  const { mode } = useApi()
  const address = run.request.public_entry ?? run.request.storefront_url
  return (
    <header className="wrap pt-8 pb-5 sm:pt-10">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl break-words sm:text-[2.5rem]">{displayName(run)}</h1>
            <Status state={run.status} />
            {mode === 'live' && run.request.mode === 'replay' && <Tag tone="mark">Synthetic test</Tag>}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-ink-2">
            <SourceLink url={address}>{address.replace(/^https:\/\//, '').replace(/\/$/, '')}</SourceLink>
            <span>Started {formatDateTime(run.created_at)}</span>
          </p>
        </div>
        {!isPending(run) && <RunAgain run={run} />}
      </div>
    </header>
  )
}

function RunAgain({ run }: { run: Run }) {
  const { mode } = useApi()
  // Synthetic replays use a fictional address the URL mode cannot visit.
  if (mode === 'live' && run.request.mode === 'replay') return null
  return (
    <Button asChild>
      <Link to={`/${mode}`} state={mode === 'live' ? { request: run.request } : undefined}>
        <RotateCcw aria-hidden /> {mode === 'demo' ? 'Play another example' : 'Edit and run again'}
      </Link>
    </Button>
  )
}

const TERMINAL: ProgressState[] = ['completed', 'partial', 'unavailable', 'not-applicable', 'failed', 'cancelled', 'timeout']

/** What each specialist is doing, in the backend's own states. No percentages exist, so none are shown. */
function ProgressView({ run, error }: { run: Run; error: unknown }) {
  const { mode } = useApi()
  const [now, setNow] = useState(Date.now())
  const [confirm, setConfirm] = useState(false)
  const cancel = useCancelRun(run.run_id)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const elapsed = now - Date.parse(run.created_at)
  const states = Object.values(run.progress).map((p) => p.state ?? 'queued')
  const combining = run.status === 'running' && states.every((s) => TERMINAL.includes(s))
  const problem = error ? describeError(error) : null

  return (
    <div className="wrap">
      {problem && (
        <div className="mb-4">
          <Notice tone="amber" role="alert" title="Lost contact with the investigation">
            {problem.title}. The last known progress is shown below, and this page keeps trying to reconnect.
          </Notice>
        </div>
      )}
      <section aria-label="Investigation progress" className="overflow-hidden rounded-lg border border-line-2">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-xl">{run.status === 'queued' ? 'Waiting to start' : 'Investigation in progress'}</h2>
            <p className="tabular text-ink-2">{formatDuration(elapsed)} so far. The server allows about three and a half minutes.</p>
          </div>
          <Button variant="danger" onClick={() => setConfirm(true)} disabled={cancel.isPending}>
            {cancel.isPending ? 'Cancelling' : 'Cancel investigation'}
          </Button>
        </div>
        <ol aria-live="polite">
          <li>
            <ul className="grid divide-line max-md:divide-y md:auto-cols-fr md:grid-flow-col md:divide-x">
              {Object.entries(run.progress).map(([key, p]) => (
                <Specialist key={key} id={key} state={p.state ?? 'queued'} detail={p.detail ? explainGap(p.detail) : HINT[key]} />
              ))}
            </ul>
          </li>
          <li className="flex items-center gap-4 border-t px-4 py-4 sm:px-6">
            <ReceiptText aria-hidden className={cn('size-6 shrink-0', combining ? 'text-ink' : 'text-ink-3')} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Final report</span>
              <span className="text-ink-2">{combining ? 'Combining what the specialists found' : 'Starts when the specialists are done'}</span>
            </span>
            {combining ? <Status state="running" /> : <span className="font-medium text-ink-3">Waiting</span>}
          </li>
        </ol>
      </section>
      <div className="mt-4 grid gap-3">
        {elapsed > 240_000 && (
          <Notice tone="amber" title="This is taking longer than usual">
            The server normally stops after about three and a half minutes. You can keep waiting or cancel.
          </Notice>
        )}
        {cancel.error && (
          <Notice tone="red" role="alert" title={describeError(cancel.error).title}>{describeError(cancel.error).body}</Notice>
        )}
        <p className="text-ink-2">
          {mode === 'demo'
            ? 'This is a playback of a recorded run with simulated timing.'
            : 'You can leave this page. The investigation keeps running and will be in your history.'}
        </p>
      </div>
      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Cancel this investigation?"
        description="Work done so far is discarded and there will be no report. The record stays in history."
      >
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Keep running</Button>
          <Button variant="danger" onClick={() => { setConfirm(false); cancel.mutate() }}>Cancel investigation</Button>
        </div>
      </Dialog>
    </div>
  )
}

const HINT: Record<string, string> = {
  website: 'Policies, seller details and checkout',
  pricing: 'The same item at other sellers',
  reviews: 'Written accounts from customers',
  seller: 'Accounts about the business that handles checkout',
  images: 'Review screenshots supplied by an operator',
}

function Specialist({ id, state, detail }: { id: string; state: ProgressState; detail?: string }) {
  return (
    <li className="flex items-center gap-4 bg-white px-4 py-4 sm:px-6 md:flex-col md:items-start md:py-6">
      <Inspector kind={inspectorFor(id)} state={state} className="size-14 md:size-18" />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold">{specialistLabel(id)}</p>
        {detail && <p className="mb-2 break-words text-ink-2">{detail}</p>}
        <Status state={state} />
      </div>
    </li>
  )
}

function Stopped({ run }: { run: Run }) {
  const cancelled = run.status === 'cancelled'
  return (
    <div className="wrap grid gap-8">
      <Notice tone={cancelled ? 'neutral' : 'red'} title={cancelled ? 'This investigation was cancelled' : 'This investigation failed'}>
        <p>{cancelled ? 'It was stopped before a report was produced.' : explainRunError(run.error)}</p>
        <p className="mt-1">There are no findings to show. That says nothing about the merchant either way.</p>
      </Notice>
      <section aria-label="Specialist outcomes">
        <h2 className="mb-4 text-lg">How far it got</h2>
        <ul className="grid divide-line overflow-hidden rounded-lg border max-md:divide-y md:auto-cols-fr md:grid-flow-col md:divide-x">
          {Object.entries(run.progress).map(([key, p]) => (
            <Specialist key={key} id={key} state={p.state ?? 'queued'} detail={p.detail ? explainGap(p.detail) : undefined} />
          ))}
        </ul>
      </section>
    </div>
  )
}

function ReportView({ run, tab }: { run: Run; tab?: string }) {
  const { mode } = useApi()
  const { search, hash, key: locationKey } = useLocation()
  const base = `/${mode}/investigations/${run.run_id}`
  const active = TABS.find((t) => t.id === tab)
  const tabs = useRef<HTMLElement>(null)
  // On a phone the tab row scrolls, so keep the open tab in sight.
  useEffect(() => {
    const row = tabs.current
    const link = row?.querySelector<HTMLElement>('[aria-current]')
    if (row && link) row.scrollLeft = link.offsetLeft - row.offsetLeft - 48
  }, [tab])
  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    target.closest('details')?.setAttribute('open', '')
    target.querySelector('details')?.setAttribute('open', '')
    target.scrollIntoView({ block: 'start' })
    target.classList.remove('landed')
    void target.offsetWidth // restarts the animation when the same place is opened twice
    target.classList.add('landed')
  }, [hash, tab, locationKey])
  if (!active) return <Navigate to={{ pathname: `${base}/summary`, search }} replace />
  const View = active.view
  const next = mode === 'live' ? nextStep(run) : null
  const unfinished = Object.entries(run.progress).filter(([, p]) => !['completed', 'not-applicable'].includes(p.state ?? ''))
  return (
    <ReportProvider run={run}>
      <div className="sticky top-0 z-20 border-b bg-white">
        <div className="wrap flex items-center gap-4">
          <nav ref={tabs} aria-label="Report sections" className="-mb-px flex min-w-0 flex-1 gap-1 overflow-x-auto sm:-ml-3">
            {TABS.map((t) => {
              const state = run.progress[t.id]?.state
              const flag = state && !['completed', 'not-applicable'].includes(state)
              const current = t.id === active.id
              return (
                <Link
                  key={t.id}
                  to={`${base}/${t.id}`}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'flex h-14 items-center gap-2 border-b-3 border-transparent px-3 font-medium whitespace-nowrap text-ink-2 hover:text-ink focus-visible:-outline-offset-4',
                    current && 'border-ink font-semibold text-ink',
                  )}
                >
                  {state && <Inspector kind={inspectorFor(t.id)} state={state} className="size-6" />}
                  {t.label}
                  {flag && <span className="text-xs text-amber">{STATUS_LABEL[state]}</span>}
                  {t.id === 'evidence' && <span className="tabular text-xs text-ink-3">{Object.keys(run.result!.evidence).length}</span>}
                </Link>
              )
            })}
          </nav>
          <FindInReport />
        </div>
      </div>
      <div className="wrap pt-8">
        {run.status === 'partial' && active.id === 'summary' && (
          <div className="mb-8">
            <Notice tone="amber" title="This report is partial">
              {unfinished.length > 0 && (
                <>
                  Incomplete:{' '}
                  {unfinished.map(([key, p]) => `${specialistLabel(key)} (${STATUS_LABEL[p.state ?? 'queued'].toLowerCase()})`).join(', ')}.{' '}
                </>
              )}
              {run.progress.website?.state === 'unavailable' && run.progress.website.detail && (
                <strong className="font-semibold text-ink">{explainGap(run.progress.website.detail)}. </strong>
              )}
              Treat those parts as unknown, not as clear.
              {next && <p className="mt-2">{next.advice}</p>}
              {next?.retry && (
                <Button asChild size="sm" className="mt-3">
                  <Link to="/live" state={{ request: next.retry.request }}>
                    Try {next.retry.host}
                  </Link>
                </Button>
              )}
            </Notice>
          </div>
        )}
        <View />
      </div>
      <EvidenceViewer />
    </ReportProvider>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { describeError, isPending } from '@/api/client'
import { useApi } from '@/api/context'
import { useCancelRun, useRun } from '@/api/queries'
import type { ProgressState, Run } from '@/api/types'
import { Status, StatusIcon } from '@/components/Status'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Notice, Tag } from '@/components/ui/misc'
import { formatDateTime, formatDuration } from '@/lib/format'
import { explainGap, explainRunError, specialistLabel, STATUS_LABEL } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { ReportProvider } from '@/report/context'
import { EvidenceTab } from '@/report/EvidenceTab'
import { EvidenceViewer, SourceLink } from '@/report/EvidenceViewer'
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
      return <p role="status" className="text-ink-2">Loading investigation</p>
    }
    const { title, body } = describeError(query.error)
    return (
      <div className="max-w-2xl">
        <h1 className="mb-4 text-xl">Investigation</h1>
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
    <header className="mb-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl break-words">{run.request.merchant_name}</h1>
            <Status state={run.status} />
            {mode === 'live' && run.request.mode === 'replay' && <Tag tone="mark">Synthetic test</Tag>}
          </div>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-ink-2">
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
    <div className="max-w-2xl">
      {problem && (
        <div className="mb-4">
          <Notice tone="amber" role="alert" title="Lost contact with the investigation">
            {problem.title}. The last known progress is shown below, and this page keeps trying to reconnect.
          </Notice>
        </div>
      )}
      <section aria-label="Investigation progress" className="rounded-lg border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-lg">{run.status === 'queued' ? 'Waiting to start' : 'Investigation in progress'}</h2>
            <p className="tabular text-ink-2">{formatDuration(elapsed)} so far. The server allows about three and a half minutes.</p>
          </div>
          <Button variant="danger" onClick={() => setConfirm(true)} disabled={cancel.isPending}>
            {cancel.isPending ? 'Cancelling' : 'Cancel investigation'}
          </Button>
        </div>
        <ol aria-live="polite" className="divide-y divide-line">
          {Object.entries(run.progress).map(([key, progress]) => (
            <Step key={key} title={specialistLabel(key)} state={progress.state ?? 'queued'} detail={progress.detail ? explainGap(progress.detail) : HINT[key]} />
          ))}
          <Step
            title="Final report"
            state={combining ? 'running' : 'queued'}
            label={combining ? 'Running' : 'Waiting'}
            detail={combining ? 'Combining what the specialists found' : 'Starts when the specialists are done'}
          />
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

function Step({ title, state, label, detail }: { title: string; state: ProgressState; label?: string; detail?: string }) {
  return (
    <li className="flex items-start gap-3 px-4 py-3 sm:px-5">
      <StatusIcon state={state} className="mt-0.5 size-5" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail && <p className="break-words text-ink-2">{detail}</p>}
      </div>
      <span className={cn('font-medium', state === 'queued' ? 'text-ink-3' : 'text-ink')}>{label ?? STATUS_LABEL[state]}</span>
    </li>
  )
}

function Stopped({ run }: { run: Run }) {
  const cancelled = run.status === 'cancelled'
  return (
    <div className="grid max-w-2xl gap-5">
      <Notice tone={cancelled ? 'neutral' : 'red'} title={cancelled ? 'This investigation was cancelled' : 'This investigation failed'}>
        <p>{cancelled ? 'It was stopped before a report was produced.' : explainRunError(run.error)}</p>
        <p className="mt-1">There are no findings to show. That says nothing about the merchant either way.</p>
      </Notice>
      <section aria-label="Specialist outcomes">
        <h2 className="mb-2 text-lg">How far it got</h2>
        <ol className="divide-y divide-line rounded-lg border">
          {Object.entries(run.progress).map(([key, p]) => (
            <Step key={key} title={specialistLabel(key)} state={p.state ?? 'queued'} detail={p.detail ? explainGap(p.detail) : undefined} />
          ))}
        </ol>
      </section>
    </div>
  )
}

function ReportView({ run, tab }: { run: Run; tab?: string }) {
  const { mode } = useApi()
  const { search } = useLocation()
  const base = `/${mode}/investigations/${run.run_id}`
  const active = TABS.find((t) => t.id === tab)
  if (!active) return <Navigate to={{ pathname: `${base}/summary`, search }} replace />
  const View = active.view
  const unfinished = Object.entries(run.progress).filter(([, p]) => !['completed', 'not-applicable'].includes(p.state ?? ''))
  return (
    <ReportProvider run={run}>
      {run.status === 'partial' && active.id === 'summary' && (
        <div className="mb-5 max-w-5xl">
          <Notice tone="amber" title="This report is partial">
            {unfinished.length > 0 && (
              <>
                Incomplete:{' '}
                {unfinished.map(([key, p]) => `${specialistLabel(key)} (${STATUS_LABEL[p.state ?? 'queued'].toLowerCase()})`).join(', ')}.{' '}
              </>
            )}
            Treat those parts as unknown, not as clear.
          </Notice>
        </div>
      )}
      <div className="sticky top-0 z-20 -mx-4 mb-6 border-b bg-white px-4 sm:-mx-8 sm:px-8">
        <nav aria-label="Report sections" className="-mb-px flex gap-5 overflow-x-auto">
          {TABS.map((t) => {
            const state = run.progress[t.id]?.state
            const flag = state && !['completed', 'not-applicable'].includes(state)
            return (
              <Link
                key={t.id}
                to={`${base}/${t.id}`}
                aria-current={t.id === active.id ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-1.5 border-b-2 border-transparent py-2.5 font-medium whitespace-nowrap text-ink-2 hover:text-ink focus-visible:-outline-offset-2',
                  t.id === active.id && 'border-accent font-semibold text-ink',
                )}
              >
                {t.label}
                {flag && <span role="img" aria-label="incomplete" title="Incomplete" className="size-1.5 rounded-full bg-amber" />}
              </Link>
            )
          })}
        </nav>
      </div>
      <View />
      <EvidenceViewer />
    </ReportProvider>
  )
}

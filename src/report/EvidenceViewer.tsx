import { ChevronLeft, ChevronRight, ExternalLink, LoaderCircle, Maximize, ShieldCheck, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { describeError } from '@/api/client'
import { useEvidenceImage } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Notice, Tag } from '@/components/ui/misc'
import { reviewReport } from '@/lib/evidence'
import { formatDateTime, safeHref } from '@/lib/format'
import { specialistLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { useReport } from './context'
import { useObjectUrl } from './EvidenceRef'

const STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]

export function EvidenceViewer() {
  const { active, close } = useReport()
  return (
    <Dialog
      open={Boolean(active)}
      onOpenChange={(open) => !open && close()}
      title="Evidence viewer"
      hideHeader
      className="h-[calc(100dvh-2rem)] max-w-[1500px] overflow-hidden p-0"
    >
      {active && <Viewer key={active.key} />}
    </Dialog>
  )
}

function Viewer() {
  const { run, result, active, open, close, uses } = useReport()
  const key = active!.key
  const entry = result.evidence[key]
  const keys = Object.keys(result.evidence)
  const index = keys.indexOf(key)
  const image = useEvidenceImage(run.run_id, entry ? key : null, entry?.sha256)
  const url = useObjectUrl(image.data)

  const pane = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLDivElement>(null)
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null)
  const [paneWidth, setPaneWidth] = useState(0)
  const [zoom, setZoom] = useState<number | 'fit'>('fit')

  useEffect(() => {
    const element = pane.current
    if (!element) return
    const observer = new ResizeObserver(() => setPaneWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const fit = natural && paneWidth ? Math.min(1, (paneWidth - 32) / natural.width) : 1
  const scale = zoom === 'fit' ? fit : zoom
  const step = useCallback(
    (direction: 1 | -1) => {
      const next =
        direction === 1
          ? STEPS.find((s) => s > scale + 0.01)
          : STEPS.findLast((s) => s < scale - 0.01)
      if (next) setZoom(next)
    },
    [scale],
  )
  const go = useCallback(
    (offset: number) => {
      const next = keys[index + offset]
      if (next) open(next)
    },
    [index, keys, open],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === '+' || event.key === '=') step(1)
      else if (event.key === '-') step(-1)
      else if (event.key === '0') setZoom('fit')
      else if (event.key === 'ArrowRight' && zoom === 'fit') go(1)
      else if (event.key === 'ArrowLeft' && zoom === 'fit') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, go, zoom])

  const records = entry ? reviewReport(result, entry.specialist)?.records : undefined
  const record = active!.record !== undefined ? records?.[active!.record] : undefined
  const box = record && entry && record.evidence_id === entry.local_id ? record.box : undefined
  const marked = box?.length === 4 && box[2] > 0 && box[3] > 0 ? box : null

  useEffect(() => {
    if (url && natural) mark.current?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [url, natural, active?.record])

  if (!entry) {
    return (
      <div className="p-5">
        <Notice tone="red" role="alert" title="This report has no screenshot with that ID" action={<Button size="sm" onClick={close}>Close</Button>}>
          The link may come from a different investigation.
        </Notice>
      </div>
    )
  }

  const list = uses.get(key) ?? []
  const problem = image.error ? describeError(image.error) : null
  const redirected = entry.final_url && entry.final_url !== entry.source_url

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b py-2 pr-2 pl-4">
        <p className="min-w-0 flex-1 truncate">
          <span className="font-semibold">{entry.local_id}</span>
          <span className="ml-2 text-ink-3">
            {specialistLabel(entry.specialist)}, {index + 1} of {keys.length}
          </span>
        </p>
        <div className="flex items-center">
          <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => step(-1)} disabled={!url || scale <= STEPS[0]}>
            <ZoomOut />
          </Button>
          <span aria-live="polite" className="tabular w-11 text-center text-xs text-ink-2">{Math.round(scale * 100)}%</span>
          <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => step(1)} disabled={!url || scale >= 4}>
            <ZoomIn />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Fit to width" onClick={() => setZoom('fit')} disabled={!url}>
            <Maximize />
          </Button>
          <span className="mx-1.5 h-5 w-px bg-line-2" />
          <Button variant="ghost" size="icon" aria-label="Previous screenshot" onClick={() => go(-1)} disabled={index === 0}>
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next screenshot" onClick={() => go(1)} disabled={index === keys.length - 1}>
            <ChevronRight />
          </Button>
          <span className="mx-1.5 h-5 w-px bg-line-2" />
          <Button variant="ghost" size="icon" aria-label="Close" onClick={close}>
            <X />
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div ref={pane} tabIndex={0} aria-label="Screenshot, scrollable" className="relative min-h-0 flex-[3] overflow-auto bg-line/50 p-4 md:flex-1">
          {url ? (
            <div
              className="relative mx-auto bg-white shadow-sm"
              style={natural ? { width: natural.width * scale, height: natural.height * scale } : undefined}
            >
              <img
                src={url}
                alt={`Screenshot of ${entry.final_url ?? entry.source_url}`}
                className="block size-full max-w-none"
                onLoad={(e) => setNatural({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
              />
              {marked && natural && (
                <div
                  ref={mark}
                  data-testid="marked-account"
                  className="pointer-events-none absolute rounded-sm bg-mark mix-blend-multiply outline-2 outline-offset-2 outline-mark"
                  style={{
                    left: marked[0] * scale,
                    top: marked[1] * scale,
                    width: marked[2] * scale,
                    height: marked[3] * scale,
                  }}
                />
              )}
            </div>
          ) : problem ? (
            <div className="mx-auto max-w-lg pt-10">
              <Notice tone="red" role="alert" title={problem.title} action={<Button size="sm" onClick={() => image.refetch()}>Try again</Button>}>
                {problem.body}
              </Notice>
            </div>
          ) : (
            <p role="status" className="flex items-center justify-center gap-2 pt-16 text-ink-2">
              <LoaderCircle aria-hidden className="size-4 animate-spin" /> Loading and checking the original image
            </p>
          )}
        </div>

        <aside className="min-h-0 flex-[2] overflow-auto border-t p-4 md:w-80 md:flex-none md:border-t-0 md:border-l">
          <dl className="grid gap-3 [&_dt]:text-xs [&_dt]:text-ink-3">
            <div>
              <dt>Source page</dt>
              <dd><SourceLink url={entry.source_url} /></dd>
            </div>
            {redirected && (
              <div>
                <dt>Redirected to</dt>
                <dd><SourceLink url={entry.final_url!} /></dd>
              </div>
            )}
            <div>
              <dt>Captured</dt>
              <dd className="tabular">{formatDateTime(entry.captured_at)}</dd>
            </div>
            <div>
              <dt>How it was obtained</dt>
              <dd>
                {entry.kind === 'browser' && 'Captured by the investigation browser'}
                {entry.kind === 'operator' && 'Image supplied by an operator'}
                {entry.kind === 'api' && 'Rendered from a data provider’s response, not a web page'}
              </dd>
            </div>
            <div>
              <dt>Integrity</dt>
              <dd>
                {url ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck aria-hidden className="size-4 text-ink-2" /> Matches the report’s checksum
                  </span>
                ) : (
                  <span className={cn(problem && 'text-red')}>{problem ? 'Not verified' : 'Checking'}</span>
                )}
              </dd>
            </div>
            {entry.duplicate_of && (
              <div>
                <dt>Same image as</dt>
                <dd>
                  <button type="button" className="link" onClick={() => open(entry.duplicate_of!)}>
                    {result.evidence[entry.duplicate_of]?.local_id ?? 'another screenshot'}
                  </button>
                </dd>
              </div>
            )}
          </dl>

          <h3 className="mt-5 mb-2 border-t pt-4">Used in this report</h3>
          {list.length === 0 && <p className="text-ink-2">Captured as context. No finding cites it.</p>}
          <ul className="grid gap-2">
            {list.map((use, i) => {
              const chosen = use.record !== undefined && use.record === active!.record
              const body = (
                <>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                    {use.section}
                    {use.counter && <Tag>Counterevidence</Tag>}
                  </span>
                  <span className="block font-medium">{use.label}</span>
                  {use.quote && <span className="mt-0.5 block break-words text-ink-2">“{use.quote}”</span>}
                </>
              )
              return (
                <li key={i}>
                  {use.record !== undefined ? (
                    <button
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => open(key, chosen ? undefined : use.record)}
                      className={cn('w-full rounded-md border px-3 py-2 text-left hover:border-ink-3', chosen && 'border-transparent bg-mark-soft')}
                    >
                      {body}
                      <span className="mt-1 block text-xs text-accent">{chosen ? 'Hide mark' : 'Mark on screenshot'}</span>
                    </button>
                  ) : (
                    <div className="rounded-md border px-3 py-2">{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-xs break-all text-ink-3">Evidence ID {key}</p>
        </aside>
      </div>
    </div>
  )
}

export function SourceLink({ url, children }: { url?: string | null; children?: string }) {
  const href = safeHref(url)
  if (!href) return <span className="break-all">{children ?? url ?? 'Unknown'}</span>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link break-all">
      {children ?? url}
      <ExternalLink aria-label="opens in a new tab" className="ml-1 inline size-3 align-baseline" />
    </a>
  )
}

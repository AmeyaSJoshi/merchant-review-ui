import { ImageIcon, ImageOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { describeError } from '@/api/client'
import { useEvidenceImage } from '@/api/queries'
import type { Specialist } from '@/api/types'
import { hostOf } from '@/lib/format'
import { scopeLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { useReport } from './context'

/** An object URL that lives exactly as long as the component showing it. */
export function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

type Target = { entryKey: string } | { specialist: Specialist; id?: string | null }

function useTarget(target: Target) {
  const { keyFor, result } = useReport()
  const key = 'entryKey' in target ? target.entryKey : keyFor(target.specialist, target.id)
  return { key, entry: key ? result.evidence[key] : undefined }
}

/** Small inline reference. Shows the backend's own evidence ID. */
export function EvidenceRef({ record, className, ...target }: Target & { record?: number; className?: string }) {
  const { open } = useReport()
  const { key, entry } = useTarget(target)
  if (!key || !entry) return <span className="text-xs text-ink-3">No screenshot</span>
  return (
    <button
      type="button"
      onClick={() => open(key, record)}
      aria-label={`View screenshot ${entry.local_id} from ${hostOf(entry.source_url)}`}
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded border border-line-2 bg-white px-1.5 text-xs font-medium whitespace-nowrap text-ink-2 hover:border-ink-3 hover:bg-mark-soft hover:text-ink',
        className,
      )}
    >
      <ImageIcon aria-hidden className="size-3.5" />
      {entry.local_id}
    </button>
  )
}

/** Screenshot preview with its ID and source. */
export function EvidenceThumb({
  record,
  className,
  caption = true,
  ...target
}: Target & { record?: number; className?: string; caption?: boolean }) {
  const { open, run, result } = useReport()
  const { key, entry } = useTarget(target)
  const visit = entry?.specialist === 'website' ? result.website?.visits.find((v) => v.evidence_ids?.includes(entry.local_id)) : undefined
  const image = useEvidenceImage(run.run_id, key, entry?.sha256)
  const url = useObjectUrl(image.data)
  if (!key || !entry) return null
  return (
    <button
      type="button"
      onClick={() => open(key, record)}
      aria-label={`View screenshot ${entry.local_id} from ${hostOf(entry.source_url)}`}
      className={cn('group w-31 self-start sm:w-36 rounded-md text-left', className)}
    >
      <span className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-md border border-line-2 bg-canvas group-hover:border-ink-3">
        {url ? (
          <img src={url} alt="" className="size-full object-cover object-top-left" />
        ) : image.error ? (
          <span className="flex items-center gap-1.5 px-2 text-xs text-red" title={describeError(image.error).title}>
            <ImageOff aria-hidden className="size-4 shrink-0" /> Not available
          </span>
        ) : (
          <span className="size-full animate-pulse bg-line/60" />
        )}
      </span>
      {caption && (
        <span className="mt-1 block text-xs">
          <span className="block font-medium text-ink">{visit ? `${scopeLabel(visit.purpose)}, ` : ''}{entry.local_id}</span>
          <span className="block truncate text-ink-3">{hostOf(entry.final_url ?? entry.source_url)}</span>
        </span>
      )}
    </button>
  )
}

import { Empty } from '@/components/ui/misc'
import { explainGap, specialistLabel, STATUS_LABEL } from '@/lib/labels'
import { useReport } from './context'

/** A specialist that returned no report at all. */
export function Unavailable({ name }: { name: 'website' | 'pricing' | 'reviews' }) {
  const { run } = useReport()
  const progress = run.progress[name]
  const skipped = progress?.state === 'not-applicable'
  return (
    <div className="max-w-3xl">
      <Empty title={skipped ? `${specialistLabel(name)} did not apply to this merchant` : `${specialistLabel(name)} returned no report`}>
        {progress && !skipped && <p>Status: {STATUS_LABEL[progress.state ?? 'queued']}.</p>}
        {progress?.detail && <p>{explainGap(progress.detail)}.</p>}
        <p className="mt-2">
          {skipped
            ? 'Nothing was checked here, so draw no conclusion from it.'
            : 'Treat this part as unknown. It does not mean nothing was wrong.'}
        </p>
      </Empty>
    </div>
  )
}

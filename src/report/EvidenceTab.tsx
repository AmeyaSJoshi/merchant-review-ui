import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/misc'
import { formatDateTime, plural } from '@/lib/format'
import { specialistLabel } from '@/lib/labels'
import { useReport } from './context'
import { EvidenceThumb } from './EvidenceRef'

export function EvidenceTab() {
  const { result, uses } = useReport()
  const entries = Object.entries(result.evidence)
  const kinds = [...new Set(entries.map(([, e]) => e.specialist))]
  const [kind, setKind] = useState<string | null>(null)
  if (!entries.length) {
    return <div className="max-w-3xl"><Empty title="No screenshots were captured">Nothing in this report can be checked against an original page.</Empty></div>
  }
  return (
    <div>
      <div role="group" aria-label="Filter screenshots" className="mb-5 flex flex-wrap gap-1.5">
        {[null, ...kinds].map((k) => (
          <Button key={k ?? 'all'} size="sm" className="rounded-full" aria-pressed={kind === k} variant={kind === k ? 'primary' : 'secondary'} onClick={() => setKind(k)}>
            {k ? specialistLabel(k) : 'All'} {entries.filter(([, e]) => !k || e.specialist === k).length}
          </Button>
        ))}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6 gap-y-8">
        {entries.filter(([, e]) => !kind || e.specialist === kind).map(([key, entry]) => (
          <li key={key}>
            <EvidenceThumb entryKey={key} className="w-full" />
            <p className="text-xs text-ink-3">
              {formatDateTime(entry.captured_at)}
              <span className="block">
                {entry.duplicate_of ? `Same image as ${result.evidence[entry.duplicate_of]?.local_id ?? 'another'}` : uses.get(key)?.length ? `Cited ${plural(uses.get(key)!.length, 'time')}` : 'Context only'}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

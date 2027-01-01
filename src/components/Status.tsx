import {
  Ban,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDotDashed,
  CircleSlash,
  Clock,
  LoaderCircle,
  Minus,
} from 'lucide-react'
import type { ProgressState } from '@/api/types'
import { STATUS_LABEL } from '@/lib/labels'
import { cn } from '@/lib/utils'

const ICONS = {
  queued: CircleDashed,
  running: LoaderCircle,
  completed: CircleCheck,
  partial: CircleDotDashed,
  failed: CircleAlert,
  cancelled: Ban,
  unavailable: CircleSlash,
  'not-applicable': Minus,
  timeout: Clock,
}
const COLOR: Record<ProgressState, string> = {
  queued: 'text-ink-3',
  running: 'text-accent',
  completed: 'text-ink',
  partial: 'text-amber',
  failed: 'text-red',
  cancelled: 'text-ink-3',
  unavailable: 'text-amber',
  'not-applicable': 'text-ink-3',
  timeout: 'text-red',
}

export function StatusIcon({ state, className }: { state: ProgressState; className?: string }) {
  const Icon = ICONS[state] ?? CircleDashed
  return (
    <Icon
      aria-hidden
      className={cn('size-4 shrink-0', COLOR[state], state === 'running' && 'animate-spin', className)}
    />
  )
}

export function Status({ state, className }: { state: ProgressState; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 align-middle font-medium whitespace-nowrap', COLOR[state], className)}>
      <StatusIcon state={state} />
      {STATUS_LABEL[state] ?? state}
    </span>
  )
}

import { AlertTriangle, CircleAlert, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  neutral: 'border-line bg-canvas text-ink-2',
  accent: 'border-transparent bg-accent-soft text-accent-dark',
  amber: 'border-amber-line bg-amber-soft text-amber',
  red: 'border-red-line bg-red-soft text-red',
  mark: 'border-transparent bg-mark text-ink',
}
export type Tone = keyof typeof TONES

export function Tag({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-px text-xs font-medium [&_svg]:size-3.5',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Notice({
  tone = 'neutral',
  title,
  children,
  action,
  role,
}: {
  tone?: 'neutral' | 'amber' | 'red'
  title?: string
  children?: ReactNode
  action?: ReactNode
  role?: 'alert' | 'status'
}) {
  const Icon = tone === 'red' ? CircleAlert : tone === 'amber' ? AlertTriangle : Info
  return (
    <div
      role={role}
      className={cn('flex flex-wrap items-start gap-x-3 gap-y-2 rounded-md border px-3.5 py-3', {
        'border-line bg-canvas': tone === 'neutral',
        'border-amber-line bg-amber-soft': tone === 'amber',
        'border-red-line bg-red-soft': tone === 'red',
      })}
    >
      <Icon
        aria-hidden
        className={cn('mt-0.5 size-4 shrink-0 text-ink-3', {
          'text-amber': tone === 'amber',
          'text-red': tone === 'red',
        })}
      />
      <div className="min-w-0 flex-1 basis-60">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-ink-2">{children}</div>}
      </div>
      {action}
    </div>
  )
}

export function Section({
  title,
  aside,
  children,
  id,
  className,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
  id?: string
  className?: string
}) {
  return (
    <section id={id} className={cn('min-w-0 scroll-mt-20 rounded-md', className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg">{title}</h2>
        {aside && <div className="text-ink-3">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-2 px-5 py-6">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-prose text-ink-2">{children}</div>}
    </div>
  )
}

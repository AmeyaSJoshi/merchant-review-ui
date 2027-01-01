import { CornerDownLeft, ImageIcon, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { useApi } from '@/api/context'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { matchEntries, reportEntries, type Entry } from '@/lib/find'
import { plural } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useReport } from './context'

const PER_GROUP = 6

export function FindInReport() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.('input, textarea, select, [role=dialog]')
      const shortcut = (event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)
      if (!shortcut || document.querySelector('[role=dialog]')) return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} aria-label="Find in this report" className="text-sm">
        <Search aria-hidden />
        <span className="max-md:hidden">Find in report</span>
        <kbd className="ml-1 rounded bg-canvas px-1.5 font-sans text-xs text-ink-3 max-md:hidden">/</kbd>
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="Find in this report" hideHeader className="top-[10vh] max-h-[80vh] max-w-2xl translate-y-0 overflow-hidden p-0">
        <Finder onDone={() => setOpen(false)} />
      </Dialog>
    </>
  )
}

function Finder({ onDone }: { onDone: () => void }) {
  const { run, open } = useReport()
  const { mode } = useApi()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [cursor, setCursor] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const entries = useMemo(() => reportEntries(run), [run])
  const found = useMemo(() => matchEntries(entries, text), [entries, text])
  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>()
    for (const e of found) map.set(e.group, [...(map.get(e.group) ?? []), e])
    return [...map]
  }, [found])
  // A plain list for the arrow keys, in the order shown.
  const limit = text.trim() ? PER_GROUP : 2
  const visible = groups.flatMap(([, items]) => items.slice(0, limit))

  useEffect(() => input.current?.focus(), [])
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const choose = (entry?: Entry) => {
    if (!entry) return
    onDone()
    if (entry.evidence) open(entry.evidence)
    else navigate({ pathname: `/${mode}/investigations/${run.run_id}/${entry.tab}`, hash: entry.hash })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') setCursor((c) => Math.min(c + 1, visible.length - 1))
    else if (event.key === 'ArrowUp') setCursor((c) => Math.max(c - 1, 0))
    else if (event.key === 'Enter') choose(visible[cursor])
    else return
    event.preventDefault()
  }

  return (
    <div className="flex max-h-[80vh] flex-col">
      <div className="flex items-center gap-3 border-b px-5">
        <Search aria-hidden className="size-5 shrink-0 text-ink-3" />
        <input
          ref={input}
          role="combobox"
          aria-expanded
          aria-controls="find-results"
          aria-activedescendant={visible.length ? `find-${cursor}` : undefined}
          aria-label="Find in this report"
          placeholder="Try refund, a seller, or a screenshot ID"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-3"
          value={text}
          onChange={(e) => { setText(e.target.value); setCursor(0) }}
          onKeyDown={onKeyDown}
        />
        <span aria-live="polite" className="text-xs text-ink-3">{plural(found.length, 'match', 'matches')}</span>
      </div>
      <div ref={list} id="find-results" role="listbox" aria-label="Matches" className="overflow-y-auto p-2">
        {groups.map(([group, items]) => (
          <div key={group} role="group" aria-label={group} className="mb-2">
            <p className="px-3 pt-2 pb-1 text-xs font-semibold text-ink-3">
              {group}{items.length > limit && `, ${limit} of ${items.length}`}
            </p>
            {items.slice(0, limit).map((entry) => {
              const i = visible.indexOf(entry)
              return (
                <div
                  key={i}
                  id={`find-${i}`}
                  role="option"
                  aria-selected={i === cursor}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => choose(entry)}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-md px-3 py-2', i === cursor && 'bg-canvas')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{entry.label}</span>
                    {entry.detail && <span className="block truncate text-xs text-ink-2">{entry.detail}</span>}
                  </span>
                  {entry.evidence && <ImageIcon aria-hidden className="size-4 shrink-0 text-ink-3" />}
                  {i === cursor && <CornerDownLeft aria-hidden className="size-4 shrink-0 text-ink-3" />}
                </div>
              )
            })}
          </div>
        ))}
        {!found.length && (
          <p className="px-3 py-6 text-ink-2">
            Nothing in this report mentions that. It may not have been checked, so treat it as unknown.
          </p>
        )}
      </div>
    </div>
  )
}

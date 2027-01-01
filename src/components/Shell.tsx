import { History as HistoryIcon, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApi } from '@/api/context'
import type { Mode } from '@/api/client'
import { cn } from '@/lib/utils'

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span className="leading-tight">
        <span className="block font-bold tracking-tight">Credio</span>
        <span className="block text-xs text-ink-3">Merchant investigations</span>
      </span>
    </span>
  )
}

function NavItem({ to, end, icon, children }: { to: string; end?: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex h-9 items-center gap-2.5 rounded-md px-2.5 font-medium text-ink-2 hover:bg-line/60 hover:text-ink [&_svg]:size-4',
          isActive && 'bg-white font-semibold text-ink shadow-[0_0_0_1px_var(--color-line)]',
        )
      }
    >
      {icon}
      {children}
    </NavLink>
  )
}

export function ModeSwitch() {
  const { mode } = useApi()
  const option = (value: Mode, label: string) => (
    <Link
      to={`/${value}`}
      aria-current={mode === value ? 'true' : undefined}
      className={cn(
        'flex h-7 flex-1 items-center justify-center rounded px-3 text-xs font-semibold text-ink-2 hover:text-ink',
        mode === value && (value === 'demo' ? 'bg-mark text-ink' : 'bg-ink text-white hover:text-white'),
      )}
    >
      {label}
    </Link>
  )
  return (
    <div role="group" aria-label="Data source" className="flex rounded-md border border-line-2 bg-white p-0.5">
      {option('demo', 'Demo')}
      {option('live', 'Live')}
    </div>
  )
}

export function Shell() {
  const { mode } = useApi()
  const { pathname } = useLocation()
  const nav = (
    <>
      <NavItem to={`/${mode}`} end icon={<Search aria-hidden />}>
        Investigate
      </NavItem>
      <NavItem to={`/${mode}/history`} icon={<HistoryIcon aria-hidden />}>
        History
      </NavItem>
    </>
  )
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-canvas px-4 py-2.5 lg:hidden">
        <Link to={`/${mode}`} className="rounded">
          <Logo />
        </Link>
        <ModeSwitch />
        <nav aria-label="Main" className="flex w-full gap-1">
          {nav}
        </nav>
      </header>

      <div className="hidden border-r bg-canvas lg:block">
        <div className="sticky top-0 flex h-dvh flex-col p-3">
          <Link to={`/${mode}`} className="mb-5 rounded px-1.5 pt-1.5">
            <Logo />
          </Link>
          <nav aria-label="Main" className="grid gap-0.5">
            {nav}
          </nav>
          <div className="mt-auto">
            <p className="mb-1.5 px-0.5 text-xs font-semibold text-ink-2">Data source</p>
            <ModeSwitch />
            <p className="mt-2 px-0.5 text-xs text-ink-3">
              {mode === 'demo'
                ? 'Recorded example reports about a fictional shop.'
                : 'The investigation server on this computer.'}
            </p>
          </div>
        </div>
      </div>

      <div className="min-w-0">
        {mode === 'demo' && (
          <div className="border-b border-mark bg-mark-soft px-4 py-2 text-xs sm:px-8">
            <strong className="font-bold">Demo mode.</strong> Fictional shop, recorded example data. Nothing here
            describes a real merchant.
          </div>
        )}
        <main id="main" key={pathname.split('/')[3] ?? pathname} className="px-4 pt-6 pb-20 sm:px-8 sm:pt-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

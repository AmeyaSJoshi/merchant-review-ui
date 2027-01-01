import { History as HistoryIcon, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApi } from '@/api/context'
import type { Mode } from '@/api/client'
import { cn } from '@/lib/utils'

function NavItem({ to, end, icon, children }: { to: string; end?: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center gap-2 rounded-md px-3 font-medium text-ink-2 hover:text-ink [&_svg]:size-4 [&_svg]:max-sm:hidden',
          isActive && 'bg-canvas font-semibold text-ink',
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
        'flex h-8 flex-1 items-center justify-center rounded-[0.45rem] px-3 text-xs font-semibold text-ink-2 hover:text-ink',
        mode === value && (value === 'demo' ? 'bg-mark text-ink' : 'bg-ink text-white hover:text-white'),
      )}
    >
      {label}
    </Link>
  )
  return (
    <div role="group" aria-label="Data source" className="flex rounded-md bg-canvas p-1">
      {option('demo', 'Demo')}
      {option('live', 'Live')}
    </div>
  )
}

export function Shell() {
  const { mode } = useApi()
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      {mode === 'demo' && (
        <div className="bg-mark text-xs">
          <p className="wrap py-1.5">
            <strong className="font-bold">Demo mode.</strong> Fictional shop, recorded example data. Nothing here
            describes a real merchant.
          </p>
        </div>
      )}
      <header className="border-b bg-white">
        <div className="wrap flex h-16 items-center gap-2 sm:gap-6">
          <Link to={`/${mode}`} aria-label="Credio merchant investigations" className="flex items-center gap-2.5 rounded">
            <img src="/favicon.svg" alt="" className="size-8" />
            <span className="font-display text-lg font-semibold tracking-tight max-sm:hidden">Credio</span>
          </Link>
          <nav aria-label="Main" className="flex gap-1">
            <NavItem to={`/${mode}`} end icon={<Search aria-hidden />}>Investigate</NavItem>
            <NavItem to={`/${mode}/history`} icon={<HistoryIcon aria-hidden />}>History</NavItem>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-xs text-ink-3 max-lg:hidden">
              {mode === 'demo' ? 'Showing recorded examples' : 'Real investigations'}
            </span>
            <ModeSwitch />
          </div>
        </div>
      </header>
      <main id="main" key={pathname.split('/')[3] ?? pathname} className="flex-1 pb-24">
        <Outlet />
      </main>
    </div>
  )
}

import { createContext, useContext } from 'react'
import { Navigate, Outlet, useParams } from 'react-router'
import type { InvestigationApi, Mode } from './client'
import { demoApi } from './demo'
import { liveApi } from './live'

const ApiContext = createContext<InvestigationApi | null>(null)
const REMEMBER = 'credio.mode'

export const rememberedMode = (): Mode =>
  localStorage.getItem(REMEMBER) === 'live' ? 'live' : 'demo'

/**
 * The address decides the data source: /demo/... or /live/... . There is no fallback
 * from one to the other, so a failed live request can only ever show an error.
 */
export function ModeRoute() {
  const { mode } = useParams()
  if (mode !== 'demo' && mode !== 'live') return <Navigate to={`/${rememberedMode()}`} replace />
  localStorage.setItem(REMEMBER, mode)
  return (
    <ApiContext value={mode === 'live' ? liveApi : demoApi}>
      <Outlet key={mode} />
    </ApiContext>
  )
}

export function useApi() {
  const api = useContext(ApiContext)
  if (!api) throw new Error('useApi must be used inside a /demo or /live route')
  return api
}

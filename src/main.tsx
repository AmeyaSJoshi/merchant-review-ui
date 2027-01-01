import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { ModeRoute, rememberedMode } from './api/context'
import { Shell } from './components/Shell'
import { Dashboard } from './pages/Dashboard'
import { History } from './pages/History'
import { Investigation } from './pages/Investigation'
import { NotFound, RouteError } from './pages/NotFound'
import './index.css'

// The proxy only trusts 127.0.0.1, so "localhost" would load but could not fetch anything.
if (location.hostname === 'localhost') {
  location.replace(location.href.replace('//localhost', '//127.0.0.1'))
}

const queries = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, networkMode: 'always' }, mutations: { networkMode: 'always' } },
})

const router = createBrowserRouter([
  { path: '/', element: <Navigate to={`/${rememberedMode()}`} replace /> },
  {
    path: '/:mode',
    element: <ModeRoute />,
    errorElement: <RouteError />,
    children: [
      {
        element: <Shell />,
        children: [
          {
            errorElement: <RouteError />,
            children: [
              { index: true, element: <Dashboard /> },
              { path: 'history', element: <History /> },
              { path: 'investigations/:runId', element: <Investigation /> },
              { path: 'investigations/:runId/:tab', element: <Investigation /> },
              { path: '*', element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)

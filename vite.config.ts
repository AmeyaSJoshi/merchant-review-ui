import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

const HOST = '127.0.0.1'
const PORT = 5173
const BACKEND = 'http://127.0.0.1:8010'
const SELF = `http://${HOST}:${PORT}`

/**
 * Same-origin development proxy described in the backend's docs/frontend.md.
 * The backend has no login, so only the investigation routes are forwarded and
 * requests from any other website open in the same browser are refused before
 * the Origin header is rewritten.
 */
const proxy: Record<string, ProxyOptions> = {
  '^/v2/investigations(?:/|[?]|$)': {
    target: BACKEND,
    changeOrigin: true,
    bypass(req) {
      const origin = req.headers.origin
      if (
        req.headers.host !== `${HOST}:${PORT}` ||
        (origin && origin !== SELF) ||
        (!origin && !['GET', 'HEAD'].includes(req.method ?? ''))
      ) {
        return false
      }
      req.headers.origin = BACKEND
    },
    configure(server) {
      // Tell the interface plainly that the backend is not running.
      server.on('error', (_error, _req, res) => {
        if ('headersSent' in res && !res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'backend_unreachable' }))
        }
      })
    },
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: HOST, port: PORT, strictPort: true, cors: false, proxy },
  preview: { host: HOST, port: PORT, strictPort: true, cors: false, proxy },
})

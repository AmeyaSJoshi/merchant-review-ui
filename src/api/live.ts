import { ApiError, verifyImage, type InvestigationApi } from './client'
import type { HistoryFilters, HistoryPage, Run } from './types'

const BASE = '/v2/investigations'
const TIMEOUT_MS = 20_000

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response
  try {
    response = await fetch(BASE + path, {
      ...init,
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError'
    throw new ApiError(timedOut ? 'request_timeout' : 'backend_unreachable')
  }
  if (response.ok) return response
  // Application errors are {"error": code}. Host, origin and proxy failures may be plain text.
  let code = response.status === 403 ? 'forbidden' : `http_${response.status}`
  try {
    const body = await response.json()
    if (typeof body?.error === 'string') code = body.error
  } catch {
    /* plain text */
  }
  throw new ApiError(code, response.status)
}

async function json(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new ApiError('unexpected_response', response.status)
  }
}

function asRun(value: unknown): Run {
  const run = value as Run | null
  const finished = run?.status === 'completed' || run?.status === 'partial'
  if (
    !run?.run_id ||
    !run.request ||
    !run.progress ||
    (run.schema_version ?? '2.0') !== '2.0' ||
    (finished && !run.result)
  ) {
    throw new ApiError('unexpected_response', 200)
  }
  return run
}

export function historyQuery(filters: HistoryFilters) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }
  const text = query.toString()
  return text ? `?${text}` : ''
}

export const liveApi: InvestigationApi = {
  mode: 'live',
  async start(input, { idempotencyKey }) {
    try {
      const response = await request('/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(input),
      })
      return asRun(await json(response))
    } catch (error) {
      // Without --public-web the server has no POST handler at this address.
      if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
        throw new ApiError('url_mode_disabled', error.status)
      }
      throw error
    }
  },
  async get(runId) {
    return asRun(await json(await request(`/${encodeURIComponent(runId)}`)))
  },
  async cancel(runId) {
    return asRun(
      await json(await request(`/${encodeURIComponent(runId)}`, { method: 'DELETE' })),
    )
  },
  async list(filters) {
    const page = (await json(await request(historyQuery(filters)))) as HistoryPage | null
    if (!Array.isArray(page?.items)) throw new ApiError('unexpected_response', 200)
    return page
  },
  async evidence(runId, evidenceId, sha256) {
    const response = await request(
      `/${encodeURIComponent(runId)}/evidence/${encodeURIComponent(evidenceId)}`,
    )
    const mime = response.headers.get('Content-Type')?.split(';')[0] ?? ''
    if (mime !== 'image/png' && mime !== 'image/jpeg') {
      throw new ApiError('unexpected_response', response.status)
    }
    return verifyImage(await response.arrayBuffer(), sha256, mime)
  },
}

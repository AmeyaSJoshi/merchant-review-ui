/**
 * Demonstration data source. It never contacts the backend: everything comes from
 * public/demo-data, copied unchanged from the backend's examples/investigation.
 *
 * Starting a demo plays a recorded run back with simulated timing. The playback gets
 * its own run ID, so evidence keys (which embed the run ID) are re-keyed to match.
 * Report contents, screenshots, checksums and capture times are not altered.
 */
import { ApiError, isPending, verifyImage, type InvestigationApi } from './client'
import type { HistoryItem, ProgressState, Run } from './types'

export type Scenario = 'completed' | 'partial' | 'failed'

export const DEMO_URL = 'https://larkspur.example/'
export const SCENARIOS: { id: Scenario; label: string; hint: string }[] = [
  { id: 'completed', label: 'Completed report', hint: 'All three specialists finish' },
  { id: 'partial', label: 'Partial report', hint: 'The review site blocks access' },
  { id: 'failed', label: 'Failed investigation', hint: 'Every specialist times out' },
]

const ROOT = '/demo-data'
const FILES = {
  completed: `${ROOT}/completed/run.json`,
  partial: `${ROOT}/partial/run.json`,
  failed: `${ROOT}/failed.json`,
  cancelled: `${ROOT}/cancelled.json`,
}

interface Playback {
  runId: string
  scenario: Scenario
  startedAt: number
  cancelledAt?: number
}

const STORE = 'credio.demo.playbacks'

function playbacks(): Playback[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? '[]')
  } catch {
    return []
  }
}
function save(list: Playback[]) {
  sessionStorage.setItem(STORE, JSON.stringify(list.slice(-20)))
}

const files = new Map<string, Promise<Run>>()
function load(file: keyof typeof FILES): Promise<Run> {
  let hit = files.get(file)
  if (!hit) {
    hit = fetch(FILES[file]).then((response) => {
      if (!response.ok) throw new ApiError('unexpected_response', response.status)
      return response.json() as Promise<Run>
    })
    hit.catch(() => files.delete(file))
    files.set(file, hit)
  }
  return hit
}

const prefix = (runId: string) => `m-${runId.replaceAll('-', '').slice(0, 16)}-`

/** Website runs first, then pricing and reviews together, as the backend does it. */
const SCHEDULE: Record<string, [number, number]> = {
  website: [800, 3600],
  pricing: [3600, 6400],
  reviews: [3600, 5600],
}
export const PLAYBACK_MS = 7600

export function playbackState(recorded: Run, playback: Playback, now: number): Run {
  const elapsed = now - playback.startedAt
  const text = JSON.stringify(recorded)
    .replaceAll(recorded.run_id, playback.runId)
    .replaceAll(prefix(recorded.run_id), prefix(playback.runId))
  const run = JSON.parse(text) as Run
  const stamp = (ms: number) => new Date(playback.startedAt + ms).toISOString()
  run.created_at = stamp(0)
  const stop = playback.cancelledAt ? playback.cancelledAt - playback.startedAt : null
  if (stop !== null && stop < PLAYBACK_MS) {
    run.status = 'cancelled'
    run.updated_at = stamp(stop)
    run.result = null
    run.error = null
    for (const key of Object.keys(run.progress)) {
      run.progress[key] = { state: 'cancelled', detail: '' }
    }
    return run
  }
  if (elapsed >= PLAYBACK_MS) {
    run.updated_at = stamp(PLAYBACK_MS)
    return run
  }
  run.status = elapsed < 800 ? 'queued' : 'running'
  run.updated_at = stamp(Math.max(0, elapsed))
  run.result = null
  run.error = null
  for (const key of Object.keys(run.progress)) {
    const [from, to] = SCHEDULE[key] ?? [0, PLAYBACK_MS]
    const state: ProgressState = elapsed < from ? 'queued' : 'running'
    if (elapsed < to) run.progress[key] = { state, detail: '' }
  }
  return run
}

async function find(runId: string): Promise<Run> {
  const playback = playbacks().find((p) => p.runId === runId)
  if (playback) return playbackState(await load(playback.scenario), playback, Date.now())
  for (const file of Object.keys(FILES) as (keyof typeof FILES)[]) {
    const run = await load(file)
    if (run.run_id === runId) return run
  }
  throw new ApiError('run_not_found', 404)
}

export const demoApi: InvestigationApi = {
  mode: 'demo',
  async start(input, { scenario }) {
    let host = ''
    try {
      host = new URL(input.url).hostname
    } catch {
      /* handled below */
    }
    if (host !== new URL(DEMO_URL).hostname) throw new ApiError('demo_url_only', 422)
    const playback: Playback = {
      runId: crypto.randomUUID(),
      scenario: (scenario as Scenario) ?? 'completed',
      startedAt: Date.now(),
    }
    save([...playbacks(), playback])
    return find(playback.runId)
  },
  get: find,
  async cancel(runId) {
    const run = await find(runId)
    if (!isPending(run)) return run
    save(playbacks().map((p) => (p.runId === runId ? { ...p, cancelledAt: Date.now() } : p)))
    return find(runId)
  },
  async list({ merchant, status, since, until, limit = 20, offset = 0 }) {
    const recorded = await Promise.all((Object.keys(FILES) as (keyof typeof FILES)[]).map(load))
    const played = await Promise.all(playbacks().map((p) => find(p.runId)))
    const rows: HistoryItem[] = [...played, ...recorded]
      .map((run) => ({
        run_id: run.run_id,
        merchant_name: run.request.merchant_name,
        status: run.status,
        created_at: run.created_at,
        updated_at: run.updated_at,
        mode: run.request.mode ?? ('replay' as const),
      }))
      .filter(
        (row) =>
          (!merchant || row.merchant_name.toLowerCase().includes(merchant.toLowerCase())) &&
          (!status || row.status === status) &&
          (!since || row.created_at.slice(0, 10) >= since) &&
          (!until || row.created_at.slice(0, 10) <= until),
      )
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    const end = offset + limit
    return { items: rows.slice(offset, end), next_offset: end < rows.length ? end : null }
  },
  async evidence(runId, evidenceId, sha256) {
    const run = await find(runId)
    const entry = run.result?.evidence[evidenceId]
    if (!entry) throw new ApiError('evidence_not_found', 404)
    const folder = run.status === 'partial' ? 'partial' : 'completed'
    const response = await fetch(`${ROOT}/${folder}/${entry.local_id}.png`)
    if (!response.ok) throw new ApiError('image_unavailable', response.status)
    return verifyImage(await response.arrayBuffer(), sha256, entry.mime)
  },
}

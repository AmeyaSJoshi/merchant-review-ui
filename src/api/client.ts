import type { HistoryFilters, HistoryPage, Run, UrlInput } from './types'

export type Mode = 'demo' | 'live'

/** The one interface both data sources implement. Pages never know which they hold. */
export interface InvestigationApi {
  mode: Mode
  start(input: UrlInput, options: { idempotencyKey: string; scenario?: string }): Promise<Run>
  get(runId: string): Promise<Run>
  cancel(runId: string): Promise<Run>
  list(filters: HistoryFilters): Promise<HistoryPage>
  /** Original image bytes, released only after the checksum has been verified. */
  evidence(runId: string, evidenceId: string, sha256: string): Promise<Blob>
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number | null = null,
  ) {
    super(code)
    this.name = 'ApiError'
  }
  get retryable() {
    return this.status === null || this.status >= 500
  }
}

export const isPending = (run: Pick<Run, 'status'>) =>
  run.status === 'queued' || run.status === 'running'

const MESSAGES: Record<string, { title: string; body: string }> = {
  backend_unreachable: {
    title: 'The investigation server is not running',
    body: 'Start the backend on this computer, then try again. The README has the command.',
  },
  request_timeout: {
    title: 'The server took too long to answer',
    body: 'Check that the backend is still running, then try again.',
  },
  url_mode_disabled: {
    title: 'URL investigations are turned off on the server',
    body: 'Restart the backend with the --public-web option.',
  },
  invalid_input: {
    title: 'The server rejected these details',
    body: 'Use public https:// pages only. Login, cart and checkout links are not accepted, and extra product links must be on the merchant’s own site.',
  },
  input_too_large: {
    title: 'Too much was submitted',
    body: 'Remove some of the optional links and try again.',
  },
  busy: {
    title: 'The server is already at its limit',
    body: 'Two investigations can run at once. Wait for one to finish or cancel it, then try again.',
  },
  idempotency_conflict: {
    title: 'This request conflicts with an earlier one',
    body: 'Submit the form again to start a fresh investigation.',
  },
  run_not_found: {
    title: 'No investigation has this ID',
    body: 'It may have been deleted or expired, or it may belong to the other data source.',
  },
  live_unavailable: {
    title: 'The server has live investigations disabled',
    body: 'Restart the backend with the --public-web option.',
  },
  history_unavailable: {
    title: 'The server cannot read its saved reports',
    body: 'Restart the backend. If this continues, its storage folder needs attention.',
  },
  storage_unavailable: {
    title: 'The server cannot read its saved reports',
    body: 'Restart the backend. If this continues, its storage folder needs attention.',
  },
  forbidden: {
    title: 'The server refused this request',
    body: 'Open the dashboard at http://127.0.0.1:5173 exactly. Other addresses are blocked.',
  },
  image_unavailable: {
    title: 'The server no longer has this screenshot',
    body: 'The finding still names its source page, but the original image cannot be checked.',
  },
  evidence_not_found: {
    title: 'The server no longer has this screenshot',
    body: 'The finding still names its source page, but the original image cannot be checked.',
  },
  run_pending: {
    title: 'This investigation is still running',
    body: 'Screenshots become available when the report is finished.',
  },
  checksum_mismatch: {
    title: 'This screenshot failed its integrity check',
    body: 'The image does not match the checksum in the report, so it is not shown. Do not rely on it as evidence.',
  },
  checksum_unsupported: {
    title: 'This browser cannot verify the screenshot',
    body: 'Open the dashboard at http://127.0.0.1:5173 in a current browser.',
  },
  unexpected_response: {
    title: 'The server sent something this dashboard cannot read',
    body: 'The backend may be a different version. Nothing has been filled in to cover the gap.',
  },
  demo_url_only: {
    title: 'Demo mode cannot investigate real websites',
    body: 'It only plays back the fictional Larkspur shop. Switch to live to investigate this address.',
  },
}

export function describeError(error: unknown): { title: string; body: string } {
  if (error instanceof ApiError) {
    const known = MESSAGES[error.code]
    if (known) return known
    return {
      title: 'The request failed',
      body: `The server answered ${error.status ?? 'without a status'} (${error.code}).`,
    }
  }
  return { title: 'Something went wrong', body: 'Reload the page and try again.' }
}

/** docs/frontend.md: "Check sha256 before display." */
export async function verifyImage(bytes: ArrayBuffer, sha256: string, mime: string) {
  if (!globalThis.crypto?.subtle) throw new ApiError('checksum_unsupported')
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (hex !== sha256.toLowerCase()) throw new ApiError('checksum_mismatch', 200)
  return new Blob([bytes], { type: mime })
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})
const dateOnly = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const valid = (value?: string | null) => Boolean(value) && !Number.isNaN(Date.parse(value!))

/** The contract stores UTC, so the interface says UTC. */
export const formatDateTime = (value?: string | null) =>
  valid(value) ? `${dateTime.format(new Date(value!))} UTC` : 'Unknown time'

export const formatDate = (value?: string | null) =>
  valid(value) ? dateOnly.format(new Date(value!)) : 'Undated'

export function formatDuration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(seconds / 60)
  return minutes ? `${minutes} min ${String(seconds % 60).padStart(2, '0')} s` : `${seconds} s`
}

/**
 * Prices arrive as decimal strings and are shown without passing through
 * floating point, so what the analyst reads is exactly what was recorded.
 */
export function formatMoney(value?: string | null, currency?: string | null): string | null {
  if (value === null || value === undefined || value === '') return null
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value)
  if (!match) return [currency, value].filter(Boolean).join(' ')
  const whole = match[2].replace(/\B(?=(\d{3})+$)/g, ',')
  const cents = (match[3] ?? '').replace(/0+$/, '').padEnd(2, '0')
  return `${match[1] ? '−' : ''}${currency ? `${currency} ` : ''}${whole}.${cents}`
}

/** "-36.00" becomes { text: "36% lower", direction: "lower" } */
export function formatDelta(value?: string | null) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  if (number === 0) return { text: 'Same price', direction: 'same' as const }
  const size = value.replace(/^[-+]/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  const direction = number < 0 ? ('lower' as const) : ('higher' as const)
  return { text: `${size}% ${direction}`, direction }
}

export function hostOf(url?: string | null) {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

/** Report links come from scraped pages. Only plain https links become clickable. */
export function safeHref(url?: string | null) {
  if (!url) return undefined
  try {
    return new URL(url).protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

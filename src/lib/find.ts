import type { Listing, Run } from '@/api/types'
import { reviewReport } from './evidence'
import { formatDate, formatDateTime, formatMoney, hostOf } from './format'
import { categoryLabel, fieldLabel, priceReason, scopeLabel, specialistLabel } from './labels'
import { missingInformation } from './missing'
import { topicFor } from './topics'

export interface Entry {
  group: string
  label: string
  detail?: string
  tab: string
  /** Element to scroll to on that tab. */
  hash?: string
  /** Opens this screenshot instead of moving to a tab. */
  evidence?: string
}

/** Every fact in a report as one searchable list. */
export function reportEntries(run: Run): Entry[] {
  const result = run.result
  if (!result) return []
  const entries: Entry[] = []
  for (const f of result.relationships) {
    entries.push({ group: 'Findings', label: f.title, detail: f.explanation, tab: 'summary', hash: `finding-${f.code}` })
  }
  for (const f of result.website?.findings ?? []) {
    entries.push({ group: 'Website', label: fieldLabel(f.field), detail: `${f.excerpt} (${scopeLabel(f.scope)})`, tab: 'website', hash: topicFor(f.field) })
  }
  result.pricing?.products.forEach((product, i) => {
    const add = (l: Listing, note: string) =>
      entries.push({
        group: 'Prices',
        label: `${l.seller || 'Unknown seller'}, ${formatMoney(l.price, l.currency) ?? 'no price'}`,
        detail: [l.product?.name, note].filter(Boolean).join('. '),
        tab: 'pricing',
        hash: `product-${i}`,
      })
    add(product.merchant, 'This merchant')
    for (const c of product.candidates) add(c.listing, priceReason(c.reason))
  })
  for (const specialist of ['reviews', 'seller', 'images'] as const) {
    reviewReport(result, specialist)?.records.forEach((r, i) =>
      entries.push({
        group: 'Customer accounts',
        label: r.body,
        detail: [r.posted ? formatDate(r.posted) : (r.date_label ?? 'Undated'), ...((r.status ?? 'included') === 'included' ? [] : ['Not counted']), ...new Set((r.findings ?? []).map((f) => categoryLabel(f.category)))].join(', '),
        tab: 'reviews',
        hash: `account-${specialist}-${i}`,
      }),
    )
  }
  for (const q of result.questions) entries.push({ group: 'Follow-up questions', label: q, tab: 'summary', hash: 'questions' })
  for (const g of missingInformation(run)) {
    for (const item of g.items) entries.push({ group: 'Missing information', label: item, detail: g.label, tab: 'summary', hash: 'missing' })
  }
  for (const text of result.limitations) entries.push({ group: 'Limits', label: text, tab: 'summary', hash: 'limits' })
  for (const [key, e] of Object.entries(result.evidence)) {
    entries.push({
      group: 'Screenshots',
      label: e.local_id,
      detail: `${specialistLabel(e.specialist)}, ${hostOf(e.final_url ?? e.source_url) ?? 'unknown page'}, ${formatDateTime(e.captured_at)}`,
      tab: 'evidence',
      evidence: key,
    })
  }
  return entries
}

/** Every word typed must appear somewhere in the entry. */
export function matchEntries(entries: Entry[], text: string) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  return entries.filter((e) => {
    const hay = `${e.group} ${e.label} ${e.detail ?? ''}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

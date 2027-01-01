import type { Result, ReviewRecord, ReviewReport, Run, Specialist } from '@/api/types'
import { categoryLabel, fieldLabel, reviewGroup, scopeLabel } from './labels'

/**
 * Specialists cite evidence by local ID. The run-level library is keyed by the full
 * ID the API needs, so every lookup goes through this one function.
 */
export function evidenceKey(result: Result, specialist: Specialist, localId?: string | null) {
  if (!localId) return null
  for (const [key, entry] of Object.entries(result.evidence)) {
    if (entry.specialist === specialist && entry.local_id === localId) return key
  }
  return null
}

export function reviewReport(result: Result, specialist: Specialist): ReviewReport | null {
  if (specialist === 'reviews') return result.reviews ?? null
  if (specialist === 'seller') return result.seller_reviews ?? null
  if (specialist === 'images') return result.approved_images ?? null
  return null
}

export interface Use {
  section: 'Finding' | 'Website' | 'Pricing' | 'Customer reviews'
  label: string
  quote?: string
  counter?: boolean
  /** Index into the specialist's review records. Review IDs repeat for duplicates. */
  record?: number
}

/** Everything in the report that relies on each screenshot. */
export function evidenceUses(run: Run): Map<string, Use[]> {
  const uses = new Map<string, Use[]>()
  const result = run.result
  if (!result) return uses
  const add = (key: string | null, use: Use) => {
    if (!key || !result.evidence[key]) return
    const list = uses.get(key) ?? []
    list.push(use)
    uses.set(key, list)
  }
  for (const finding of result.relationships) {
    for (const key of finding.evidence_ids) add(key, { section: 'Finding', label: finding.title })
    for (const key of finding.counterevidence ?? []) {
      if (!finding.evidence_ids.includes(key)) {
        add(key, { section: 'Finding', label: finding.title, counter: true })
      }
    }
  }
  for (const finding of result.website?.findings ?? []) {
    add(evidenceKey(result, 'website', finding.evidence_id), {
      section: 'Website',
      label: `${fieldLabel(finding.field)}, ${scopeLabel(finding.scope).toLowerCase()}`,
      quote: finding.excerpt,
    })
  }
  for (const product of result.pricing?.products ?? []) {
    for (const listing of [product.merchant, ...product.candidates.map((c) => c.listing)]) {
      add(evidenceKey(result, 'pricing', listing.evidence_id), {
        section: 'Pricing',
        label: `${listing.seller || 'Unknown seller'}, listed price`,
      })
    }
  }
  for (const specialist of ['reviews', 'seller', 'images'] as const) {
    reviewReport(result, specialist)?.records.forEach((record, index) =>
      add(evidenceKey(result, specialist, record.evidence_id), {
        section: 'Customer reviews',
        label: record.findings?.length
          ? [...new Set(record.findings.map((f) => categoryLabel(f.category)))].join(', ')
          : 'Customer account',
        quote: record.body,
        record: index,
      }),
    )
  }
  return uses
}

/** The record a citation points at: same image, same review, and the counted copy. */
export function citedRecord(
  result: Result,
  evidenceId: string,
  reviewId: string,
): { record: ReviewRecord; index: number } | null {
  const entry = result.evidence[evidenceId]
  const records = entry && reviewReport(result, entry.specialist)?.records
  if (!records) return null
  const index = records.findIndex(
    (r) =>
      r.review_id === reviewId &&
      r.evidence_id === entry.local_id &&
      (r.status ?? 'included') === 'included',
  )
  return index < 0 ? null : { record: records[index], index }
}

/** Every counted account came from the merchant's own pages. */
export function onlyMerchantChosen(report: ReviewReport) {
  const counted = report.records.filter((r) => (r.status ?? 'included') === 'included')
  return counted.length > 0 && counted.every((r) => reviewGroup(r.kind) === 'merchant')
}

import type { Run } from '@/api/types'
import { readableGaps } from './gaps'
import { specialistLabel } from './labels'

export interface MissingGroup {
  key: string
  label: string
  items: string[]
}

/** What the report could not establish, grouped by who was looking for it. */
export function missingInformation(run: Run): MissingGroup[] {
  const result = run.result
  const groups: MissingGroup[] = []
  const reports: Record<string, { gaps: string[] } | null | undefined> = {
    website: result?.website,
    pricing: result?.pricing,
    reviews: result?.reviews,
    seller: result?.seller_reviews,
    images: result?.approved_images,
  }
  for (const key of new Set([...Object.keys(run.progress), ...Object.keys(reports)])) {
    const report = reports[key]
    const progress = run.progress[key]
    const items = new Set<string>()
    const gaps = report?.gaps ?? []
    for (const line of readableGaps(progress?.detail && !gaps.includes(progress.detail) ? [progress.detail, ...gaps] : gaps)) items.add(line)
    if (key === 'pricing') {
      for (const product of report ? (result?.pricing?.products ?? []) : []) {
        const name = product.merchant.product?.name || 'the item'
        if (!product.merchant.price) items.add(`No verified merchant price for ${name}.`)
        else if (!product.metrics.median) items.add(`No median price for ${name}: too few comparable sellers.`)
      }
    }
    if (progress && !report && !items.size && progress.state !== 'not-applicable') {
      items.add('This part of the investigation returned nothing.')
    }
    if (items.size) groups.push({ key, label: specialistLabel(key), items: [...items] })
  }
  if (result && !result.seller) {
    groups.push({
      key: 'identity',
      label: 'Merchant identity',
      items: ['No seller name was confirmed on the pages checked.'],
    })
  }
  return groups
}

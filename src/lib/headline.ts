import type { Run } from '@/api/types'
import { onlyMerchantChosen } from './evidence'
import { formatDelta, plural } from './format'
import { COMPARISON_LABEL, explainGap, handoffLabel, pricingCoverage } from './labels'
import { topicFor } from './topics'

export interface Headline {
  value: string
  note: string
}

/** The one thing each specialist established, in the backend's own numbers. Missing stays "Unknown". */
export function headline(run: Run, key: string): Headline {
  const progress = run.progress[key]
  const result = run.result
  if (progress?.state === 'not-applicable') return { value: 'Did not apply', note: 'Nothing was checked here' }
  const unknown = (note: string): Headline => ({ value: 'Unknown', note })
  const silent = progress?.detail ? explainGap(progress.detail) : 'This check returned nothing'

  if (key === 'website') {
    const site = result?.website
    if (!site || (progress?.state === 'unavailable' && !site.findings.length)) return unknown(silent)
    if (site.comparison.outcome !== 'unresolved') return { value: COMPARISON_LABEL[site.comparison.outcome], note: handoffLabel(site.handoff) }
    const has = (topic: string) => site.findings.some((f) => f.side === 'storefront' && topicFor(f.field) === topic)
    return {
      value: has('returns') ? 'Return terms found' : 'No return terms found',
      note: has('returns') ? 'Not compared with checkout' : 'On the pages checked. They may be elsewhere',
    }
  }
  if (key === 'pricing') {
    const products = result?.pricing?.products
    if (!products) return unknown(silent)
    const compared = products.filter((p) => formatDelta(p.metrics.deviation_percent))
    if (!compared.length) {
      return { value: 'No comparison', note: pricingCoverage(products[0]?.pricing.reason_codes[0] ?? 'insufficient-evidence') }
    }
    const { metrics, merchant } = compared[0]
    const more = products.length - 1
    return {
      value: formatDelta(metrics.deviation_percent)!.text,
      note: `Against the median of ${plural(metrics.sellers, 'seller')}${more ? ` for ${merchant.product?.name || 'one item'}. ${plural(more, 'more item')} checked` : ''}`,
    }
  }
  const report = key === 'seller' ? result?.seller_reviews : key === 'images' ? result?.approved_images : result?.reviews
  if (!report) return unknown(silent)
  const { written_count: read, complaint_count: complaints } = report.reviews
  if (!read) return unknown('No written customer accounts were verified')
  if (complaints === null) return { value: `${plural(read, 'account')} read`, note: 'Complaints could not be established' }
  if (complaints === 0 && onlyMerchantChosen(report)) {
    return { value: `${plural(read, 'testimonial')} read`, note: 'Published by the merchant, so complaints may be missing' }
  }
  if (complaints === 0) return { value: `${plural(read, 'account')} read`, note: 'No complaint in this small sample. Others may exist' }
  return { value: `${complaints} of ${plural(read, 'account')}`, note: `${complaints === 1 ? 'Describes' : 'Describe'} a problem. Unverified statements` }
}

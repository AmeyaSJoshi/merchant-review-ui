import type { Candidate, Listing, ProductComparison } from '@/api/types'

export type Verification = 'page' | 'feed' | 'quote' | 'lead' | 'unverified'

/** Mirrors the backend's provenance rules in pricing/compare.py. */
export function verification(listing: Listing): Verification {
  if (listing.source === 'browser' && listing.evidence_id) return 'page'
  if (listing.source === 'api' && listing.origin === 'retail-catalog') return 'feed'
  if (listing.source === 'api') return 'quote'
  if (listing.source === 'lead') return 'lead'
  return 'unverified'
}

export const VERIFICATION_LABEL: Record<Verification, string> = {
  page: 'Verified on page',
  feed: 'Retailer data feed',
  quote: 'Third-party quote',
  lead: 'Unverified search result',
  unverified: 'Not verified',
}

export interface ChartRow {
  name: string
  price: number
  label: string
  kind: 'merchant' | 'comparable'
}

/** Only the merchant and accepted sellers in one currency are drawn. Nothing is estimated. */
export function chartRows(product: ProductComparison, format: (l: Listing) => string): ChartRow[] {
  const { merchant } = product
  const usable = (l: Listing) => l.price != null && Number(l.price) > 0 && l.currency === merchant.currency
  if (!usable(merchant) || merchant.issues?.length) return []
  const accepted = product.candidates.filter((c) => c.status === 'accepted' && usable(c.listing))
  if (!accepted.length) return []
  const row = (l: Listing, kind: ChartRow['kind']): ChartRow => ({
    name: l.seller || 'Unknown seller',
    price: Number(l.price),
    label: format(l),
    kind,
  })
  return [row(merchant, 'merchant'), ...accepted.map((c) => row(c.listing, 'comparable'))].sort(
    (a, b) => a.price - b.price,
  )
}

export function groupCandidates(candidates: Candidate[]) {
  return {
    accepted: candidates.filter((c) => c.status === 'accepted'),
    uncertain: candidates.filter((c) => c.status === 'uncertain'),
    rejected: candidates.filter((c) => c.status === 'rejected'),
  }
}

import type { BusinessType, RunRequest } from '@/api/types'
import { hostOf } from './format'

export interface Form {
  url: string
  merchant: string
  location: string
  type: BusinessType
  products: string
  competitors: string
  reviews: string
  search: boolean
}
export const EMPTY: Form = { url: '', merchant: '', location: '', type: 'unknown', products: '', competitors: '', reviews: '', search: true }

export const fromRequest = (r: RunRequest): Form => ({
  url: r.public_entry ?? r.storefront_url,
  merchant: r.merchant_name,
  location: r.location ?? '',
  type: r.business_type ?? 'unknown',
  products: (r.product_urls ?? []).join('\n'),
  competitors: (r.competitor_urls ?? []).join('\n'),
  reviews: (r.review_urls ?? []).join('\n'),
  search: r.search ?? false,
})

/**
 * Changing the address of an earlier run to another site makes its name, place and links
 * describe the wrong merchant, so they are cleared. Anything the analyst has edited stays.
 */
export function changeUrl(form: Form, url: string, earlier: Form | null): Form {
  const next = { ...form, url }
  if (!earlier || hostOf(url) === hostOf(earlier.url)) return next
  for (const key of ['merchant', 'location', 'products', 'competitors', 'reviews'] as const) {
    if (next[key] === earlier[key]) next[key] = ''
  }
  if (next.type === earlier.type) next.type = 'unknown'
  return next
}

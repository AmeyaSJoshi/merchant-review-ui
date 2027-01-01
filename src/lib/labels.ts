import type { Basis, ProgressState, RunStatus } from '@/api/types'

/** Turns an unlisted backend code into readable text instead of hiding it. */
export function humanize(code: string) {
  const text = code.replace(/[_-]+/g, ' ').trim()
  return text ? text[0].toUpperCase() + text.slice(1) : code
}
const lookup = (table: Record<string, string>) => (code: string) => table[code] ?? humanize(code)

export const STATUS_LABEL: Record<RunStatus | ProgressState, string> = {
  queued: 'Queued',
  running: 'Running',
  completed: 'Completed',
  partial: 'Partial',
  failed: 'Failed',
  cancelled: 'Cancelled',
  unavailable: 'Unavailable',
  'not-applicable': 'Not applicable',
  timeout: 'Timed out',
}

export const specialistLabel = lookup({
  website: 'Website',
  pricing: 'Pricing',
  reviews: 'Customer reviews',
  seller: 'Checkout seller reviews',
  images: 'Approved review images',
})

export const BASIS_LABEL: Record<Basis, string> = {
  'merchant-statements': 'Merchant statements',
  'customer-allegations': 'Unverified customer accounts',
  'observed-prices': 'Observed prices',
  'potential-contradiction': 'Possible contradiction',
  'positive-evidence': 'Positive accounts',
  'open-question': 'Open question',
}

export const fieldLabel = lookup({
  return_days: 'Return window',
  return_eligibility: 'Eligibility',
  return_cost: 'Return shipping cost',
  returns_excerpt: 'Returns text',
  refund_time: 'Refund timing',
  restocking_fee: 'Restocking fee',
  final_sale: 'Final sale',
  returns_denied: 'Returns refused',
  refunds_denied: 'Refunds refused',
  uncertain_terms: 'Ambiguous terms',
  exclusion: 'Exclusions',
  shipping_time: 'Shipping time',
  shipping_excerpt: 'Shipping text',
  fulfillment: 'Fulfilled by',
  renewal: 'Automatic renewal',
  recurring_charge: 'Recurring charge',
  cancellation: 'Cancellation',
  subscription_excerpt: 'Subscription text',
  seller: 'Seller named',
  operator: 'Operated by',
  processor: 'Payment processor',
  marketplace: 'Marketplace operator',
  support: 'Support contact',
  privacy_use: 'Data use',
  privacy_excerpt: 'Privacy text',
  terms_excerpt: 'Terms text',
  about_excerpt: 'About text',
  organization_excerpt: 'About the business',
  contact_excerpt: 'Contact text',
  sku: 'SKU',
  upc: 'UPC',
  gtin: 'GTIN',
  mpn: 'Part number',
})

export const scopeLabel = lookup({
  storefront: 'Home page',
  product: 'Product page',
  returns: 'Returns page',
  shipping: 'Shipping page',
  subscription: 'Subscription page',
  terms: 'Terms page',
  privacy: 'Privacy page',
  contact: 'Contact page',
  about: 'About page',
  checkout: 'Checkout page',
  reviews: 'Reviews page',
})

export const handoffLabel = lookup({
  unresolved: 'Checkout seller not established',
  unknown: 'Checkout seller not established',
  'hosted-payment': 'Hosted payment page',
  marketplace: 'Checkout runs on a marketplace',
  'different-seller': 'Checkout names a different seller',
  'same-seller': 'Checkout names the same seller',
})

export const COMPARISON_LABEL = {
  'possible-conflict': 'Terms may conflict',
  consistent: 'Compared terms agree',
  exception: 'Item-specific exception',
  unresolved: 'Could not be compared',
} as const

/** Why an offer was compared, held back or excluded. */
const PRICE_REASONS: Record<string, string> = {
  'listed-price': 'Merchant’s listed price',
  'matching-brand-model': 'Same brand and model',
  'matching-brand-mpn': 'Same brand and part number',
  'matching-gtin': 'Same product barcode (GTIN)',
  'matching-brand-name-variants': 'Same brand, name and variant',
  'different-condition': 'Different condition, so not like for like',
  'different-gtin': 'Different product barcode (GTIN)',
  'own-listing': 'The merchant’s own listing',
  'duplicate-seller': 'This seller is already counted',
  'currency-mismatch': 'Priced in a different currency',
  'out-of-stock': 'Out of stock when captured',
  'unknown-availability': 'Availability could not be confirmed',
  'missing-positive-price': 'No price could be read',
  'seller-or-item-unknown': 'Seller or item could not be identified',
  'source-unverified': 'Found in search only. The page was not verified.',
  'merchant-unverified': 'The merchant’s own price was not verified, so nothing can be compared',
  'research-only-merchant-out-of-stock': 'Same item, but the merchant’s own listing is out of stock',
  'authenticity-unverified': 'Authenticity could not be confirmed',
  'insufficient-identity': 'Too little detail to confirm it is the same item',
  'multiple-visible-prices': 'Several prices on the page',
  'multiple-offers': 'Several offers on the page',
  'price-not-visible': 'Price not visible in the screenshot',
  'name-not-visible': 'Product name not visible in the screenshot',
  'no-visible-offer': 'No visible offer on the page',
  'metadata-conflict': 'The page contradicts its own product data',
  'price-disagreement': 'The page shows conflicting prices',
  'stock-disagreement': 'The page shows conflicting stock information',
  'trade-in': 'Trade-in price',
  'carrier-contract': 'Price needs a carrier contract',
  'category-page': 'Category page, not a product',
  'access-denied': 'The site denied access',
  'transport-error': 'The page could not be loaded',
  'http-error': 'The page returned an error',
}
/** Page problems reach price reasons too, so those fall through to the page wording. */
export const priceReason = (code: string) => (code in PRICE_REASONS ? PRICE_REASONS[code] : outcomeLabel(code))

export const pricingCoverage = lookup({
  'independent-sample': 'Compared with independent sellers',
  'pairwise-only': 'Only one comparable seller, so no median',
  'insufficient-evidence': 'Not enough verified prices to compare',
  'custom-service': 'Custom service, so item prices do not apply',
  'api-evidence-in-detail': 'Includes prices read from a retailer’s data feed, which have no screenshot',
})

export const categoryLabel = lookup({
  'non-delivery': 'Order not delivered',
  'late-delivery': 'Late delivery',
  'missing-refund': 'Refund not received',
  'delayed-refund': 'Refund delayed',
  'refund-refusal': 'Refund refused',
  'unauthorized-charge': 'Unauthorized charge',
  'duplicate-charge': 'Charged twice',
  'recurring-charge': 'Unexpected recurring charge',
  cancellation: 'Trouble cancelling',
  misrepresentation: 'Not as described',
  'wrong-product': 'Wrong item received',
  'product-quality': 'Product quality',
  'counterfeit-allegation': 'Alleged counterfeit',
  support: 'Customer support',
  'unresolved-dispute': 'Open dispute',
  'other-complaint': 'Other complaint',
  positive: 'Positive feedback',
  resolution: 'Problem put right',
})
/** Categories the backend uses for good news. Everything else is a complaint. */
export const NOT_COMPLAINTS = new Set(['positive', 'resolution'])

export const RESOLUTION_LABEL = {
  resolved: 'Reported resolved',
  unresolved: 'Reported unresolved',
  unknown: 'Outcome not stated',
  mixed: 'Mixed outcomes',
  'not-applicable': 'No problem reported',
} as const

export type ReviewGroup = 'independent' | 'merchant' | 'product' | 'other'
export function reviewGroup(kind: string): ReviewGroup {
  if (kind === 'independent-directory' || kind === 'marketplace-seller') return 'independent'
  if (kind === 'testimonial' || kind === 'merchant-hosted') return 'merchant'
  if (kind === 'product' || kind === 'manufacturer') return 'product'
  return 'other'
}

export const kindLabel = lookup({
  'independent-directory': 'Independent directory',
  'marketplace-seller': 'Marketplace seller feedback',
  testimonial: 'Testimonial chosen by the merchant',
  'merchant-hosted': 'Hosted on the merchant’s site',
  product: 'Product review',
  manufacturer: 'Manufacturer review',
  marketplace: 'Marketplace-wide review',
  unknown: 'Source type unknown',
})

export const outcomeLabel = lookup({
  observed: 'Captured',
  received: 'Read',
  written: 'Written reviews found',
  'section-not-found': 'No review section found',
  'empty-section': 'Review section was empty',
  'platform-restricted': 'This site is on the investigation server’s do-not-visit list',
  'robots-disallowed': 'The site asks automated visitors to stay out (robots.txt)',
  'robots-unavailable': 'The site’s rules for automated visitors could not be read',
  'terms-restricted': 'The site’s terms do not allow automated access',
  'terms-unavailable': 'The site’s terms could not be checked first',
  captcha: 'The site asked for a human check',
  'rate-limited': 'The site limited how often it can be visited',
  'access-denied': 'Access denied by the site',
  access_denied: 'Access denied by the site',
  login_required: 'The site asked for a sign-in',
  'pending-or-challenge': 'The site asked for a browser check',
  'response-too-large': 'The page is too large for the investigation server to read',
  'excerpt-limit': 'Long page, so only part of it was quoted',
  'terms-out-of-scope': 'The site keeps its terms on another site, so access could not be confirmed',
  'schedule-restricted': 'The site limits when it can be visited',
  'request-budget': 'The visit limit for one investigation was reached',
  'document-budget': 'The page limit for one investigation was reached',
  'host-budget': 'The limit on different sites was reached',
  'image-budget': 'The screenshot limit was reached',
  'unsafe-link': 'Link refused for safety',
  'no-visible-offer': 'No price visible on the page',
  'no-results': 'Nothing listed for this merchant',
  blank: 'Page came up blank',
  'http-error': 'Page returned an error',
  'transport-error': 'Page could not be loaded',
  'render-error': 'Page could not be displayed',
  'blank-viewport': 'Page rendered blank',
  'content-changed': 'Page changed during capture',
  'identity-different': 'Listing belongs to a different business',
  'identity-uncertain': 'Could not confirm the listing is this merchant',
  'redirect-out-of-scope': 'Redirected to a site outside this investigation',
  'unsafe-redirect': 'Redirect refused for safety',
  'private-network': 'Address refused for safety',
  'unsupported-document': 'File type not supported',
  'unreadable-document': 'Page could not be read',
  'ocr-unavailable': 'Text recognition not available',
  'listing-discovered': 'Listing found',
  leads: 'Search leads found',
  'no-matching-experience': 'No matching customer accounts',
})

const SOURCES: Record<string, string> = {
  storefront: 'Storefront',
  linked: 'Linked page',
  'search-lead': 'Search result',
  subscription: 'Subscription page',
  search: 'Search',
  mangrove: 'Mangrove reviews',
  product: 'Product page',
  checkout: 'Checkout page',
  returns: 'Returns page',
  terms: 'Terms page',
  shipping: 'Shipping page',
  privacy: 'Privacy page',
  contact: 'Contact page',
  about: 'About page',
}

/**
 * Gaps and progress details arrive as sentences or as "source: reason-code".
 * Codes are translated, sentences are left exactly as written.
 */
export function explainGap(text: string) {
  const match = /^([a-z][a-z -]*): ([a-z]+(?:[-_][a-z]+)*)$/.exec(text)
  if (match) {
    const source = SOURCES[match[1]] ?? humanize(match[1])
    const reason = outcomeLabel(match[2])
    return `${source}: ${reason[0].toLowerCase()}${reason.slice(1)}`
  }
  const sentence = /^([a-z]+): (.+)$/.exec(text)
  if (sentence && SOURCES[sentence[1]]) return `${SOURCES[sentence[1]]}: ${sentence[2]}`
  return text
    .replace(/ \(([a-z]+(?:-[a-z]+)+)\)/g, (_, code: string) => `: ${outcomeLabel(code).replace(/^./, (c) => c.toLowerCase())}`)
    .replace(/\bmissing-([a-z]+)$/, '$1 not stated')
    .replace(/\b[a-z]+(?:-[a-z]+)+\b/g, (code) => KNOWN_INLINE[code] ?? code)
}
const KNOWN_INLINE: Record<string, string> = {
  'provider-unavailable': 'provider unavailable',
  'insufficient-identity': 'too little product detail',
}

export function explainRunError(error?: string | null) {
  if (!error) return 'The server did not give a reason.'
  if (error === 'interrupted') return 'The server stopped or restarted before this investigation finished.'
  if (error === 'No specialist returned a report') return 'None of the three specialists returned a report.'
  return `The server reported an internal error (${error}).`
}

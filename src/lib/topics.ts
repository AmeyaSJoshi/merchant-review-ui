/** Website findings by subject. Each finding lands in the first topic that claims its field. */
export const TOPICS: { id: string; title: string; fields: string[]; expected: boolean }[] = [
  {
    id: 'returns',
    title: 'Returns and refunds',
    fields: ['return_days', 'return_eligibility', 'return_cost', 'returns_excerpt', 'refund_time', 'restocking_fee', 'final_sale', 'returns_denied', 'refunds_denied', 'uncertain_terms', 'exclusion'],
    expected: true,
  },
  { id: 'shipping', title: 'Shipping', fields: ['shipping_time', 'shipping_excerpt', 'fulfillment'], expected: true },
  {
    id: 'subscriptions',
    title: 'Subscriptions and recurring charges',
    fields: ['renewal', 'recurring_charge', 'cancellation', 'subscription_excerpt'],
    expected: true,
  },
  {
    id: 'identity',
    title: 'Merchant identity and contact',
    fields: ['seller', 'operator', 'support', 'processor', 'marketplace'],
    expected: true,
  },
  { id: 'about', title: 'About the merchant', fields: ['about_excerpt', 'organization_excerpt', 'contact_excerpt'], expected: false },
  { id: 'legal', title: 'Terms and privacy', fields: ['privacy_use', 'privacy_excerpt', 'terms_excerpt'], expected: false },
]
export const topicFor = (field: string) => TOPICS.find((t) => t.fields.includes(field))?.id ?? 'product-details'

import type { PolicyFinding } from '@/api/types'

/** What an analyst asks about first. Plain "_excerpt" passages are left to the Website section. */
const ORDER = [
  'return_days', 'return_eligibility', 'return_cost', 'returns_denied', 'refunds_denied', 'final_sale', 'restocking_fee',
  'refund_time', 'shipping_time', 'renewal', 'recurring_charge', 'cancellation', 'seller', 'operator', 'fulfillment', 'support',
]

/** One quote for each subject the backend recognised, never the same passage twice. */
export function keyTerms(findings: PolicyFinding[], max = 6): PolicyFinding[] {
  const used = new Set<string>()
  const picked: PolicyFinding[] = []
  for (const field of ORDER) {
    const options = findings.filter((f) => f.field === field && !used.has(f.excerpt))
    // A passage cut mid-sentence is the second choice.
    const best = options.find((f) => /^[\p{Lu}\d$£€]/u.test(f.excerpt)) ?? options[0]
    if (!best) continue
    used.add(best.excerpt)
    picked.push(best)
  }
  return picked.slice(0, max)
}

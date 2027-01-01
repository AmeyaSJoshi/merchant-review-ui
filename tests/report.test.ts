import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Run } from '../src/api/types'
import { matchEntries, reportEntries } from '../src/lib/find'
import { readableGaps } from '../src/lib/gaps'
import { keyTerms } from '../src/lib/keyTerms'
import { explainGap, priceReason } from '../src/lib/labels'
import { changeUrl, EMPTY } from '../src/lib/form'
import { headline } from '../src/lib/headline'
import { markQuotes } from '../src/lib/mark'
import { displayName } from '../src/lib/name'
import { nextStep } from '../src/lib/next'

const load = (name: string): Run => JSON.parse(readFileSync(`public/demo-data/${name}/run.json`, 'utf8'))
const completed = load('completed')
const partial = load('partial')

describe('headline', () => {
  it('uses the numbers in the report', () => {
    expect(headline(completed, 'website').value).toBe('Terms may conflict')
    expect(headline(completed, 'pricing')).toEqual({ value: '36% lower', note: 'Against the median of 2 sellers' })
    expect(headline(completed, 'reviews').value).toBe('2 of 3 accounts')
  })
  it('never turns a missing check into a zero', () => {
    expect(headline(partial, 'reviews').value).toBe('Unknown')
    for (const key of ['website', 'pricing', 'reviews']) {
      expect(headline({ ...completed, result: null, progress: {} } as Run, key).value).toBe('Unknown')
    }
  })
})

describe('find in report', () => {
  const entries = reportEntries(completed)
  it('reaches every screenshot, account and question', () => {
    const count = (group: string) => entries.filter((e) => e.group === group).length
    expect(count('Screenshots')).toBe(Object.keys(completed.result!.evidence).length)
    expect(count('Customer accounts')).toBe(completed.result!.reviews!.records.length)
    expect(count('Follow-up questions')).toBe(completed.result!.questions.length)
  })
  it('needs every word to match', () => {
    expect(matchEntries(entries, 'final sale').length).toBeGreaterThan(0)
    expect(matchEntries(entries, 'refund zzz')).toEqual([])
  })
})

describe('markQuotes', () => {
  it('keeps the text intact and merges overlaps', () => {
    const parts = markQuotes('I never got my refund.', ['never got', 'got my refund', 'absent'])
    expect(parts.map((p) => p.text).join('')).toBe('I never got my refund.')
    expect(parts.filter((p) => p.marked).map((p) => p.text).join('')).toBe('never got my refund')
  })
})

describe('editing an earlier run', () => {
  const earlier = { ...EMPTY, url: 'https://www.youtube.com/', merchant: 'Youtube', reviews: 'https://r.example/youtube' }
  it('drops the old merchant when the site changes', () => {
    expect(changeUrl(earlier, 'https://www.amazon.com/', earlier)).toEqual({ ...EMPTY, url: 'https://www.amazon.com/' })
  })
  it('keeps details on the same site, and anything retyped', () => {
    expect(changeUrl(earlier, 'https://youtube.com/shop', earlier).merchant).toBe('Youtube')
    expect(changeUrl({ ...earlier, merchant: 'Amazon' }, 'https://www.amazon.com/', earlier).merchant).toBe('Amazon')
  })
})

it('explains a refused site in words', () => {
  const run = { ...completed, progress: { website: { state: 'unavailable', detail: 'storefront: platform-restricted' } }, result: { ...completed.result, website: { ...completed.result!.website, findings: [] } } } as Run
  expect(headline(run, 'website')).toEqual({ value: 'Unknown', note: 'Storefront: this site is on the investigation server’s do-not-visit list' })
})

describe('nextStep', () => {
  const stopped = (detail: string, url: string) =>
    ({ ...completed, request: { ...completed.request, public_entry: url }, progress: { website: { state: 'unavailable', detail } } }) as Run
  it('offers www once, and keeps the page', () => {
    const next = nextStep(stopped('storefront: robots-unavailable', 'https://shop.com/mug?size=2'))
    expect(next?.retry?.request.public_entry).toBe('https://www.shop.com/mug?size=2')
    expect(nextStep(stopped('storefront: robots-unavailable', 'https://www.shop.com/'))?.retry).toBeUndefined()
  })
  it('never suggests a way round a refusal', () => {
    for (const code of ['platform-restricted', 'robots-disallowed', 'terms-restricted']) {
      expect(nextStep(stopped(`storefront: ${code}`, 'https://shop.com/'))?.retry).toBeUndefined()
    }
  })
  it('stays quiet when the site was read', () => expect(nextStep(completed)).toBeNull())
})

describe('real-site wording', () => {
  it('names pages that were not found in one line and counts repeats', () => {
    expect(readableGaps(['returns: not found on the pages checked', 'search-lead: captcha', 'about: not found on the pages checked', 'search-lead: captcha'])).toEqual([
      'Search result: the site asked for a human check (2 times)',
      'Not found on the pages checked: returns and about',
    ])
  })
  it('leaves no backend codes on screen', () => {
    expect(explainGap('storefront: login_required')).toBe('Storefront: the site asked for a sign-in')
    expect(explainGap('Skipped www.amazon.com (platform-restricted).')).toContain('do-not-visit list')
    expect(explainGap('Item match unresolved: missing-color')).toBe('Item match unresolved: color not stated')
    expect(priceReason('robots-unavailable')).toContain('rules for automated visitors')
  })
  it('restores spacing in a name but never swaps it for another', () => {
    const named = (said: string) => displayName({ ...completed, request: { ...completed.request, merchant_name: 'Peakdesign' }, result: { ...completed.result, identity_basis: [`Storefront site name: ${said}`] } } as Run)
    expect(named('Peak Design')).toBe('Peak Design')
    expect(named('Another Shop')).toBe('Peakdesign')
  })
  it('finds the spacing in the site text when the site gives no name', () => {
    const named = (merchant_name: string, excerpt: string, side = 'storefront') => displayName({ ...completed, request: { ...completed.request, merchant_name }, result: { ...completed.result, identity_basis: [], website: { ...completed.result!.website, findings: [{ side, scope: 'about', field: 'organization_excerpt', value: excerpt, excerpt, evidence_id: 'web-01' }] } } } as Run)
    expect(named('Gouletpens', "Welcome to Goulet PensTM! We're glad")).toBe('Goulet Pens')
    expect(named('Gouletpens', 'The Goulet Pen Company')).toBe('Gouletpens')
    expect(named('Gouletpens', 'we sell goulet pens')).toBe('Gouletpens')
    expect(named('Gouletpens', 'Goulet. Pens are returnable')).toBe('Gouletpens')
    expect(named('Gouletpens', 'Goulet Pens', 'destination')).toBe('Gouletpens')
    expect(named('Keychron', '')).toBe('Keychron')
  })
  it('quotes each passage once', () => {
    const f = (field: string, excerpt: string) => ({ side: 'storefront' as const, scope: 'returns', field, value: excerpt, excerpt, evidence_id: 'web-01' })
    expect(keyTerms([f('returns_excerpt', 'Hi'), f('return_cost', 'A'), f('return_days', 'A'), f('shipping_time', 'B')]).map((t) => t.field)).toEqual(['return_days', 'shipping_time'])
  })
  it('does not read hand-picked praise as an absence of complaints', () => {
    const reviews = completed.result!.reviews!
    const run = { ...completed, result: { ...completed.result, reviews: { ...reviews, reviews: { ...reviews.reviews, complaint_count: 0 }, records: reviews.records.map((r) => ({ ...r, kind: 'testimonial' })) } } } as Run
    expect(headline(run, 'reviews').note).toContain('complaints may be missing')
  })
})

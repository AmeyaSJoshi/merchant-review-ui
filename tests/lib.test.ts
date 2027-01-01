import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ApiError, verifyImage } from '@/api/client'
import { PLAYBACK_MS, playbackState } from '@/api/demo'
import { historyQuery } from '@/api/live'
import type { Run } from '@/api/types'
import { citedRecord, evidenceKey, evidenceUses } from '@/lib/evidence'
import { formatDelta, formatMoney, safeHref } from '@/lib/format'
import { explainGap, reviewGroup } from '@/lib/labels'
import { missingInformation } from '@/lib/missing'
import { chartRows, groupCandidates, verification } from '@/lib/prices'
import { checkUrl, checkUrlList } from '@/lib/url'

const data = new URL('../public/demo-data/', import.meta.url)
const read = (path: string) => JSON.parse(readFileSync(new URL(path, data), 'utf8')) as Run
const completed = read('completed/run.json')
const partial = read('partial/run.json')

describe('demo data', () => {
  it.each([['completed', completed], ['partial', partial]])(
    'every %s screenshot exists and matches its checksum',
    (folder, run) => {
      for (const entry of Object.values(run.result!.evidence)) {
        const bytes = readFileSync(new URL(`${folder}/${entry.local_id}.png`, data))
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256)
      }
    },
  )
})

describe('evidence', () => {
  it('maps local IDs to the full library key', () => {
    expect(evidenceKey(completed.result!, 'website', 'web-03-1')).toBe('m-21c7dee6eaa34aa0-website-web-03-1')
    expect(evidenceKey(completed.result!, 'pricing', 'web-03-1')).toBeNull()
  })
  it('resolves a citation to the counted account, not its duplicate', () => {
    const cited = citedRecord(completed.result!, 'm-21c7dee6eaa34aa0-reviews-review-01', 'b930b5147dcdc2f9ad9df388')
    expect(cited).toMatchObject({ index: 0, record: { status: 'included' } })
  })
  it('only indexes uses for evidence in the library', () => {
    const keys = Object.keys(completed.result!.evidence)
    for (const key of evidenceUses(completed).keys()) expect(keys).toContain(key)
  })
  it('refuses an image whose checksum differs', async () => {
    const bytes = new TextEncoder().encode('tampered').buffer as ArrayBuffer
    await expect(verifyImage(bytes, '0'.repeat(64), 'image/png')).rejects.toMatchObject({ code: 'checksum_mismatch' })
  })
})

describe('demo playback', () => {
  const play = { runId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', scenario: 'completed' as const, startedAt: 1_000_000 }
  it('has no result until it finishes', () => {
    expect(playbackState(completed, play, play.startedAt + 100)).toMatchObject({ status: 'queued', result: null })
    const middle = playbackState(completed, play, play.startedAt + 4000)
    expect(middle).toMatchObject({ status: 'running', result: null, progress: { website: { state: 'completed' }, pricing: { state: 'running' } } })
    const end = playbackState(completed, play, play.startedAt + PLAYBACK_MS)
    expect(end.status).toBe('completed')
    expect(evidenceKey(end.result!, 'website', 'web-01-1')).toBe('m-aaaaaaaabbbb4ccc-website-web-01-1')
    expect(end.result!.executive_summary).toBe(completed.result!.executive_summary)
  })
  it('stays cancelled', () => {
    const run = playbackState(completed, { ...play, cancelledAt: play.startedAt + 2000 }, play.startedAt + 99_999)
    expect(run).toMatchObject({ status: 'cancelled', result: null, progress: { website: { state: 'cancelled' } } })
  })
})

describe('missing information', () => {
  it('reports the blocked review check as unknown', () => {
    const reviews = missingInformation(partial).find((g) => g.key === 'reviews')!
    expect(reviews.items).toContain('Linked review site: access denied by the site')
    expect(partial.result!.reviews!.reviews.complaint_count).toBeNull()
  })
  it('never returns an empty group', () => {
    for (const run of [completed, partial]) for (const g of missingInformation(run)) expect(g.items.length).toBeGreaterThan(0)
  })
  it('translates codes and leaves sentences alone', () => {
    expect(explainGap('product: not found on the pages checked')).toBe('Product page: not found on the pages checked')
    expect(explainGap('No candidate listings verified or discovered.')).toBe('No candidate listings verified or discovered.')
  })
})

describe('prices', () => {
  const product = completed.result!.pricing!.products[0]
  it('keeps decimal strings exact', () => {
    expect(formatMoney('1234567.10', 'USD')).toBe('USD 1,234,567.10')
    expect(formatMoney('0.1250', 'USD')).toBe('USD 0.125')
    expect(formatMoney(null, 'USD')).toBeNull()
  })
  it('describes differences in words', () => {
    expect(formatDelta('-36.00')?.text).toBe('36% lower')
    expect(formatDelta('2.04')?.text).toBe('2.04% higher')
    expect(formatDelta('0.00')?.text).toBe('Same price')
    expect(formatDelta(null)).toBeNull()
  })
  it('does not call a search lead verified', () => {
    expect(verification({ url: null, source: 'lead', price: '5' })).toBe('lead')
    expect(verification({ url: null, source: 'browser' })).toBe('unverified')
    expect(verification(product.merchant)).toBe('page')
  })
  it('leaves rejected sellers out of the chart', () => {
    const changed = structuredClone(product)
    changed.candidates[0].status = 'rejected'
    expect(chartRows(changed, () => '').map((r) => r.name)).toEqual(['Larkspur Demo Shop', 'Birch'])
    expect(groupCandidates(changed.candidates).rejected).toHaveLength(1)
  })
})

describe('reviews', () => {
  it('separates independent, merchant and product sources', () => {
    expect(['independent-directory', 'testimonial', 'merchant-hosted', 'product', 'marketplace'].map(reviewGroup)).toEqual([
      'independent', 'merchant', 'merchant', 'product', 'other',
    ])
  })
})

describe('input', () => {
  it('accepts ordinary addresses and rejects unsafe ones', () => {
    expect(checkUrl('www.shop.com/item?variant=2#top')).toEqual({ url: 'https://www.shop.com/item?variant=2' })
    for (const bad of ['', 'http://shop.com', 'https://127.0.0.1', 'https://a:b@shop.com', 'https://shop.com:8443', 'javascript:alert(1)', 'localhost']) {
      expect(checkUrl(bad), bad).toHaveProperty('error')
    }
  })
  it('limits lists and keeps product pages on the same site', () => {
    expect(checkUrlList('a.com b.com', 1)).toHaveProperty('error')
    expect(checkUrlList('https://other.com/x', 3, 'shop.com')).toHaveProperty('error')
    expect(checkUrlList('', 3, 'shop.com')).toEqual({ urls: [] })
  })
  it('only links https', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined()
    expect(safeHref('https://shop.com/')).toBe('https://shop.com/')
  })
  it('omits empty history filters', () => {
    expect(historyQuery({ merchant: 'lark spur', status: undefined, limit: 20, offset: 0 })).toBe('?merchant=lark+spur&limit=20&offset=0')
  })
  it('marks network failures as retryable', () => {
    expect(new ApiError('x').retryable).toBe(true)
    expect(new ApiError('x', 404).retryable).toBe(false)
  })
})

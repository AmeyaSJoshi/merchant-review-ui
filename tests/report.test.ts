import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Run } from '../src/api/types'
import { matchEntries, reportEntries } from '../src/lib/find'
import { headline } from '../src/lib/headline'
import { markQuotes } from '../src/lib/mark'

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

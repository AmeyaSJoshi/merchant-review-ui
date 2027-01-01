import type { Run } from '@/api/types'
import { explainGap } from './labels'

const ABSENT = /^([a-z]+): not found on the pages checked$/
/** "source: reason-code", which the lists of pages and sources already show line by line. */
const CODED = /^[a-z][a-z -]*: [a-z]+(?:[-_][a-z]+)*$/

const list = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

/** The backend's gaps in fewer lines: repeats counted once, pages that were not found named together. */
export function readableGaps(gaps: string[]): string[] {
  const absent = gaps.flatMap((gap) => ABSENT.exec(gap)?.[1] ?? [])
  const counts = new Map<string, number>()
  for (const gap of gaps) {
    if (absent.length > 1 && ABSENT.test(gap)) continue
    const text = explainGap(gap)
    counts.set(text, (counts.get(text) ?? 0) + 1)
  }
  const lines = [...counts].map(([text, n]) => (n > 1 ? `${text} (${n} times)` : text))
  if (absent.length > 1) lines.push(`Not found on the pages checked: ${list(absent)}`)
  return lines
}

export const uncodedGaps = (gaps: string[]) => gaps.filter((gap) => !CODED.test(gap))

/** The name the site gives itself, but only when it is the same name with its spacing intact. */
export function displayName(run: Run) {
  const name = run.request.merchant_name
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const said = run.result?.identity_basis.map((b) => /^Storefront site name: (.+)$/.exec(b)?.[1]).find(Boolean)
  return said && plain(said) === plain(name) ? said : name
}

import type { Run } from '@/api/types'

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** The same letters as `name`, written as separate capitalised words somewhere in `text`. */
function spaced(name: string, text: string) {
  const words = text.replace(/[™®©]|(?<=\p{Ll})TM\b/gu, '').match(/[\p{L}\p{N}]+(?:['’&-][\p{L}\p{N}]+)*|[^\s]/gu) ?? []
  return words.flatMap((first, start) => {
    if (!/^[\p{Lu}\p{N}]/u.test(first)) return []
    for (let end = start + 2; end <= words.length; end++) {
      const run = words.slice(start, end)
      if (!/^[\p{Lu}\p{N}]/u.test(run.at(-1)!)) return []
      const joined = plain(run.join(''))
      if (joined === name) return [run.join(' ')]
      if (!name.startsWith(joined)) return []
    }
    return []
  })
}

/** An address such as gouletpens.com loses the spaces in a name. Only these need looking up. */
export const mayLackSpaces = (name: string) => !/\s/.test(name.trim())

/**
 * The merchant's name with its spacing restored from the site's own words. Only spacing and capitals can change:
 * a name with different letters is never used, and with nothing to go on the name stays as it was.
 */
export function displayName(run: Run) {
  const name = run.request.merchant_name
  if (!mayLackSpaces(name)) return name
  const wanted = plain(name)
  const said = run.result?.identity_basis.map((b) => /^Storefront site name: (.+)$/.exec(b)?.[1]).find(Boolean)
  if (said && plain(said) === wanted) return said
  const counts = new Map<string, number>()
  for (const f of run.result?.website?.findings ?? []) {
    if (f.side !== 'storefront') continue
    for (const found of spaced(wanted, f.excerpt)) counts.set(found, (counts.get(found) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? name
}

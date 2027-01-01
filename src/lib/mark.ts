/** Splits text around exact quotes. Overlaps merge, and a quote that is not in the text is ignored. */
export function markQuotes(text: string, quotes: string[]) {
  const spans = quotes
    .filter(Boolean)
    .map((q) => [text.indexOf(q), q.length] as const)
    .filter(([start]) => start >= 0)
    .map(([start, length]) => [start, start + length])
    .sort((a, b) => a[0] - b[0])
  const parts: { text: string; marked: boolean }[] = []
  let at = 0
  for (const [start, end] of spans) {
    if (end <= at) continue
    if (start > at) parts.push({ text: text.slice(at, start), marked: false })
    parts.push({ text: text.slice(Math.max(start, at), end), marked: true })
    at = end
  }
  if (at < text.length) parts.push({ text: text.slice(at), marked: false })
  return parts
}

/** Friendly checks before submitting. The server still applies the full contract. */
export function checkUrl(raw: string): { url: string } | { error: string } {
  const text = raw.trim()
  if (!text) return { error: 'Enter a website or product address.' }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[\w.-]+:\d/.test(text) ? text : `https://${text}`
  let parsed: URL
  try {
    parsed = new URL(withScheme)
  } catch {
    return { error: 'This is not a web address. Example: https://www.shop.com' }
  }
  if (parsed.protocol === 'http:') return { error: 'Only secure https:// pages can be investigated.' }
  if (parsed.protocol !== 'https:') return { error: 'Use an address that starts with https://' }
  if (parsed.username || parsed.password) return { error: 'Remove the username and password from the address.' }
  if (parsed.port) return { error: 'Addresses with a port number are not accepted.' }
  if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(parsed.hostname)) {
    return { error: 'Use a public website name, such as https://www.shop.com' }
  }
  parsed.hash = ''
  return { url: parsed.href }
}

export function checkUrlList(raw: string, max: number, host?: string) {
  const lines = raw.split(/\s+/).filter(Boolean)
  if (lines.length > max) return { error: `Use at most ${max} links.` }
  const urls: string[] = []
  for (const line of lines) {
    const result = checkUrl(line)
    if ('error' in result) return { error: `${line.slice(0, 60)}: ${result.error}` }
    if (host && new URL(result.url).hostname !== host) {
      return { error: `Product links must be on ${host}.` }
    }
    urls.push(result.url)
  }
  return { urls }
}

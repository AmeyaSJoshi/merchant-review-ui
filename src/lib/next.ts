import type { Run, RunRequest } from '@/api/types'

const REFUSED = ['platform-restricted', 'robots-disallowed', 'terms-restricted', 'access-denied', 'access_denied', 'captcha', 'login_required', 'pending-or-challenge']

/** What an analyst can do when the merchant's site was never read. Null when it was. */
export function nextStep(run: Run): { advice: string; retry?: { host: string; request: RunRequest } } | null {
  const { state, detail } = run.progress.website ?? {}
  if (state !== 'unavailable' || !detail) return null
  const code = detail.split(': ').at(-1)!
  if (REFUSED.includes(code)) return { advice: 'Running it again will not help. Check this merchant by hand.' }
  if (code === 'response-too-large') return { advice: 'The address of one product page may be small enough to read. Otherwise check this merchant by hand.' }
  if (['rate-limited', 'transport-error', 'http-error'].includes(code)) return { advice: 'This can be temporary. Try again in a few minutes.' }
  if (code !== 'robots-unavailable') return null
  const url = new URL(run.request.public_entry ?? run.request.storefront_url)
  // The server does not follow a redirect from shop.com to www.shop.com when it reads a site's rules.
  if (url.hostname.startsWith('www.') || url.hostname.split('.').length > 3) {
    return { advice: 'Running it again is unlikely to help. Check this merchant by hand.' }
  }
  url.hostname = `www.${url.hostname}`
  return {
    advice: 'Some sites only answer at their www address, so that is worth one try.',
    retry: { host: url.hostname, request: { ...run.request, public_entry: url.href, product_urls: [] } },
  }
}

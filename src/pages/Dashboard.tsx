import { useMutation } from '@tanstack/react-query'
import { ChevronDown, LoaderCircle } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError, describeError } from '@/api/client'
import { useApi } from '@/api/context'
import { DEMO_URL, SCENARIOS, type Scenario } from '@/api/demo'
import type { BusinessType, HistoryFilters, RunRequest, UrlInput } from '@/api/types'
import { HistoryList } from '@/components/HistoryList'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { Notice } from '@/components/ui/misc'
import { checkUrl, checkUrlList } from '@/lib/url'
import { cn } from '@/lib/utils'

interface Form {
  url: string
  merchant: string
  location: string
  type: BusinessType
  products: string
  competitors: string
  reviews: string
  search: boolean
}
const EMPTY: Form = { url: '', merchant: '', location: '', type: 'unknown', products: '', competitors: '', reviews: '', search: true }

const fromRequest = (r: RunRequest): Form => ({
  url: r.public_entry ?? r.storefront_url,
  merchant: r.merchant_name,
  location: r.location ?? '',
  type: r.business_type ?? 'unknown',
  products: (r.product_urls ?? []).join('\n'),
  competitors: (r.competitor_urls ?? []).join('\n'),
  reviews: (r.review_urls ?? []).join('\n'),
  search: r.search ?? false,
})

export function Dashboard() {
  const api = useApi()
  const demo = api.mode === 'demo'
  const navigate = useNavigate()
  const state = useLocation().state as { request?: RunRequest; url?: string } | null
  const [form, setForm] = useState<Form>(() => {
    if (demo) return { ...EMPTY, url: DEMO_URL }
    if (state?.request) return fromRequest(state.request)
    return { ...EMPTY, url: state?.url ?? '' }
  })
  const [scenario, setScenario] = useState<Scenario>('completed')
  const [advanced, setAdvanced] = useState(Boolean(state?.request))
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [filters, setFilters] = useState<HistoryFilters>({})
  // Retrying the same details reuses the key, so the server never starts a duplicate.
  const attempt = useRef({ body: '', key: '' })

  const start = useMutation({
    mutationFn: (input: UrlInput) => {
      const body = JSON.stringify([input, scenario])
      if (attempt.current.body !== body) attempt.current = { body, key: crypto.randomUUID() }
      return api.start(input, { idempotencyKey: attempt.current.key, scenario })
    },
    onSuccess: (run) => navigate(`/${api.mode}/investigations/${run.run_id}`),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'idempotency_conflict') attempt.current.body = ''
    },
  })

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
    start.reset()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const next: typeof errors = {}
    const entry = checkUrl(form.url)
    if ('error' in entry) next.url = entry.error
    const host = 'url' in entry ? new URL(entry.url).hostname : undefined
    const lists = {
      products: checkUrlList(form.products, 3, host),
      competitors: checkUrlList(form.competitors, 8),
      reviews: checkUrlList(form.reviews, 5),
    }
    for (const key of ['products', 'competitors', 'reviews'] as const) {
      const result = lists[key]
      if (result.error) next[key] = result.error
    }
    setErrors(next)
    if (next.products || next.competitors || next.reviews) setAdvanced(true)
    if (Object.keys(next).length || !('url' in entry)) {
      if (next.url) document.getElementById('url')?.focus()
      return
    }
    start.mutate({
      url: entry.url,
      search: form.search,
      business_type: form.type,
      ...(form.merchant.trim() && { merchant_name: form.merchant.trim() }),
      ...(form.location.trim() && { location: form.location.trim() }),
      ...(lists.products.urls?.length && { product_urls: lists.products.urls }),
      ...(lists.competitors.urls?.length && { competitor_urls: lists.competitors.urls }),
      ...(lists.reviews.urls?.length && { review_urls: lists.reviews.urls }),
    })
  }

  const failure = start.error ? describeError(start.error) : null
  const wrongMode = start.error instanceof ApiError && start.error.code === 'demo_url_only'

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl">Investigate a merchant</h1>
      <p className="mt-1 max-w-prose text-ink-2">
        Checks the website, compares product prices and reads customer reviews, then links every finding to a
        screenshot.
      </p>

      <form onSubmit={submit} noValidate className="mt-5 rounded-lg border border-line-2">
        <div className="p-4 sm:p-5">
          <label htmlFor="url" className="mb-1.5 block font-semibold">
            Merchant website or product address
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://www.shop.com/product"
              className="h-11 text-base sm:flex-1"
              value={form.url}
              maxLength={2048}
              aria-invalid={Boolean(errors.url)}
              aria-describedby="url-note"
              onChange={(e) => set('url', e.target.value)}
            />
            <Button type="submit" variant="primary" size="lg" disabled={start.isPending}>
              {start.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
              {start.isPending ? 'Starting' : 'Start investigation'}
            </Button>
          </div>
          <p id="url-note" className={cn('mt-1.5 text-xs text-ink-3', errors.url && 'text-red')}>
            {errors.url ??
              (demo
                ? 'Demo mode plays back a recorded investigation of this fictional shop.'
                : 'Use public pages you are allowed to investigate. A product page gives the best price comparison.')}
          </p>

          {demo && (
            <fieldset className="mt-4">
              <legend className="mb-1.5 font-semibold">Example to play back</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {SCENARIOS.map((s) => (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2 hover:border-ink-3 has-checked:border-accent has-checked:bg-accent-soft"
                  >
                    <input
                      type="radio"
                      name="scenario"
                      className="mt-1 accent-accent"
                      checked={scenario === s.id}
                      onChange={() => setScenario(s.id)}
                    />
                    <span>
                      <span className="block font-medium">{s.label}</span>
                      <span className="block text-xs text-ink-2">{s.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {failure && (
            <div className="mt-4">
              <Notice
                tone="red"
                role="alert"
                title={failure.title}
                action={
                  wrongMode ? (
                    <Button size="sm" asChild>
                      <Link to="/live" state={{ url: form.url }}>Switch to live</Link>
                    </Button>
                  ) : undefined
                }
              >
                {failure.body}
              </Notice>
            </div>
          )}
        </div>

        {!demo && (
          <div className="border-t">
            <button
              type="button"
              aria-expanded={advanced}
              aria-controls="advanced"
              onClick={() => setAdvanced(!advanced)}
              className="flex w-full items-center gap-2 px-4 py-2.5 font-medium text-ink-2 hover:text-ink sm:px-5"
            >
              <ChevronDown aria-hidden className={cn('size-4 transition-transform', !advanced && '-rotate-90')} />
              Advanced settings
            </button>
            {advanced && (
              <div id="advanced" className="grid gap-x-5 gap-y-4 px-4 pt-1 pb-5 sm:grid-cols-2 sm:px-5">
                <Field id="merchant" label="Merchant name" hint="Helps find the right business. Guessed from the address if empty.">
                  <Input id="merchant" value={form.merchant} maxLength={500} onChange={(e) => set('merchant', e.target.value)} />
                </Field>
                <Field id="location" label="Location" hint="City and state, to tell similar businesses apart.">
                  <Input id="location" value={form.location} maxLength={500} onChange={(e) => set('location', e.target.value)} />
                </Field>
                <Field id="type" label="Business type" hint="Price comparison only applies to standard products.">
                  <Select id="type" value={form.type} onChange={(e) => set('type', e.target.value as BusinessType)}>
                    <option value="unknown">Not sure</option>
                    <option value="retail">Retail</option>
                    <option value="subscription">Subscription</option>
                    <option value="service">Service</option>
                  </Select>
                </Field>
                <div>
                  <p className="mb-1 font-semibold">Web search</p>
                  <label className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      className="mt-1 accent-accent"
                      checked={form.search}
                      onChange={(e) => set('search', e.target.checked)}
                    />
                    <span>
                      Search for competing sellers and reviews
                      <span className="block text-xs text-ink-3">
                        Sends the merchant name, location and product names to an outside search service.
                      </span>
                    </span>
                  </label>
                </div>
                {(
                  [
                    ['products', 'Product pages', 'Up to 3, on the merchant’s own site. One per line.'],
                    ['competitors', 'Competitor product pages', 'Up to 8. Replaces the automatic price search.'],
                    ['reviews', 'Review pages', 'Up to 5. Replaces the automatic review search.'],
                  ] as const
                ).map(([key, label, hint]) => (
                  <Field key={key} id={key} label={label} hint={hint} error={errors[key]}>
                    <Textarea
                      id={key}
                      spellCheck={false}
                      value={form[key]}
                      aria-invalid={Boolean(errors[key])}
                      aria-describedby={`${key}-note`}
                      onChange={(e) => set(key, e.target.value)}
                    />
                  </Field>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      <div className="mt-10">
        <h2 className="mb-3 text-lg">Recent investigations</h2>
        <HistoryList
          filters={filters}
          onChange={setFilters}
          pageSize={8}
          footer={
            <Link to={`/${api.mode}/history`} className="link font-medium">
              View full history
            </Link>
          }
        />
      </div>
    </div>
  )
}

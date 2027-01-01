import type { ReactNode } from 'react'
import type { Candidate, Listing, ProductComparison } from '@/api/types'
import { Empty, Notice, Section, Tag } from '@/components/ui/misc'
import { formatDateTime, formatDelta, formatMoney, hostOf, plural } from '@/lib/format'
import { readableGaps } from '@/lib/gaps'
import { priceReason, pricingCoverage } from '@/lib/labels'
import { groupCandidates, verification, VERIFICATION_LABEL } from '@/lib/prices'
import { useReport } from './context'
import { EvidenceRef } from './EvidenceRef'
import { SourceLink } from './EvidenceViewer'
import { PriceChart } from './PriceChart'
import { Unavailable } from './Unavailable'
import { VisitTable } from './Website'

export function Pricing() {
  const { run, result } = useReport()
  const report = result.pricing
  if (!report) return <Unavailable name="pricing" />
  const incomplete = run.progress.pricing?.state !== 'completed'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
      {(incomplete || report.gaps.length > 0) && (
        <Notice tone="amber" title="The price check is incomplete">
          <ul>
            {readableGaps([...new Set([run.progress.pricing?.detail, ...report.gaps].filter(Boolean) as string[])]).map((gap) => <li key={gap}>{gap}</li>)}
          </ul>
        </Notice>
      )}
      {report.products.length === 0 && (
        <Empty title="No product was compared">No item price was verified on the merchant’s site, so there is nothing to compare.</Empty>
      )}
      {report.products.map((product, i) => <Product key={i} product={product} id={`product-${i}`} />)}
      <Section title="Pages checked">
        <VisitTable visits={report.visits} specialist="pricing" />
        {(report.pending_urls?.length ?? 0) > 0 && (
          <p className="mt-2 text-ink-2">{plural(report.pending_urls!.length, 'more page was', 'more pages were')} found but not checked in time.</p>
        )}
      </Section>
    </div>
  )
}

const DETAILS = ['brand', 'model', 'condition', 'color', 'size', 'capacity', 'pack', 'variant', 'region', 'sku', 'gtin', 'mpn']
const details = (listing: Listing) =>
  DETAILS.map((key) => [key, listing.product?.[key]] as const).filter(([, v]) => v && /[\p{L}\p{N}]/u.test(String(v)))

function Product({ product, id }: { product: ProductComparison; id: string }) {
  const { merchant, metrics } = product
  const groups = groupCandidates(product.candidates)
  const delta = formatDelta(metrics.deviation_percent)
  const price = formatMoney(merchant.price, merchant.currency)
  const unverifiedMerchant = verification(merchant) !== 'page' && verification(merchant) !== 'feed'

  return (
    <Section id={id} title={merchant.product?.name || 'Unidentified product'}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <div className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
          {details(merchant).map(([key, value]) => (
            <span key={key}><span className="text-ink-3">{key === 'sku' || key === 'gtin' || key === 'mpn' ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1)}</span> {value}</span>
          ))}
        </div>

        <dl className="grid divide-line overflow-hidden rounded-lg border max-sm:divide-y sm:grid-cols-3 sm:divide-x">
          <Figure label="Merchant price" value={price} missing="No verified price">
            {unverifiedMerchant && price ? VERIFICATION_LABEL[verification(merchant)] : merchant.available === false ? 'Out of stock when captured' : merchant.available == null ? 'Availability unknown' : 'In stock when captured'}
            {merchant.evidence_id && <span className="mt-2 block"><EvidenceRef specialist="pricing" id={merchant.evidence_id} /></span>}
          </Figure>
          <Figure label="Median of comparable sellers" value={formatMoney(metrics.median, merchant.currency)} missing="Not available">
            {metrics.median ? `From ${plural(metrics.sellers, 'seller')}, ${formatMoney(metrics.low, merchant.currency)} to ${formatMoney(metrics.high, merchant.currency)}` : pricingCoverage(product.pricing.reason_codes[0] ?? 'insufficient-evidence')}
          </Figure>
          <Figure label="Merchant compared with median" value={delta?.text ?? null} missing="Not available">
            {metrics.review_price === true && <Tag tone="amber">Outside the {metrics.threshold_percent}% review threshold</Tag>}
            {metrics.review_price === false && `Within the ${metrics.threshold_percent}% review threshold`}
            {metrics.review_price == null && 'Needs at least two comparable sellers'}
          </Figure>
        </dl>

        {merchant.issues && merchant.issues.length > 0 && (
          <Notice tone="amber" title="The merchant’s own price could not be relied on">
            {merchant.issues.map(priceReason).join('. ')}
          </Notice>
        )}

        <PriceChart product={product} />

        <div>
          <h3 className="mb-2">Price comparison</h3>
          {groups.accepted.length > 0 ? (
            <Table>
              <Row listing={merchant} merchant />
              {groups.accepted.map((c, i) => <Row key={i} listing={c.listing} candidate={c} />)}
            </Table>
          ) : (
            <p className="text-ink-2">No comparable seller was verified. The merchant’s price is neither high nor low on this evidence.</p>
          )}
          <p className="mt-2 text-xs text-ink-3">Advertised item prices. Shipping and taxes are excluded unless shown.</p>
        </div>

        <Held
          title="Not used: could not be confirmed"
          note="These might be the same item, but the evidence was not good enough. Their prices are not in the median."
          items={groups.uncertain}
        />
        <Held
          title="Excluded from the comparison"
          note="These were checked and ruled out. Their prices are not in the median."
          items={groups.rejected}
        />

        {product.api_only && (
          <Notice title="Separate third-party price quotes">
            {product.api_only.provider} quoted a median of {formatMoney(product.api_only.median, product.api_only.currency)} across{' '}
            {product.api_only.sellers.join(', ')}. These quotes were not verified on the sellers’ pages and have no screenshot.
          </Notice>
        )}
      </div>
    </Section>
  )
}

function Figure({ label, value, missing, children }: { label: string; value: string | null; missing: string; children?: ReactNode }) {
  return (
    <div className="bg-white px-5 py-4">
      <dt className="text-ink-2">{label}</dt>
      <dd>
        <span className={value ? 'tabular my-1 block font-display text-2xl font-semibold' : 'my-1 block py-1 font-display text-xl text-ink-2'}>{value ?? missing}</span>
        <span className="text-xs text-ink-2">{children}</span>
      </dd>
    </div>
  )
}

function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-md border" tabIndex={0} role="region" aria-label="Price comparison table">
      <table className="w-full min-w-[46rem] text-left">
        <thead className="border-b bg-canvas text-xs text-ink-2">
          <tr className="[&>th]:px-3.5 [&>th]:py-2 [&>th]:font-semibold">
            <th scope="col">Seller</th>
            <th scope="col" className="text-right!">Item price</th>
            <th scope="col">Merchant’s price is</th>
            <th scope="col">Shipping</th>
            <th scope="col">How it was checked</th>
            <th scope="col">Evidence</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  )
}

function Row({ listing, candidate, merchant }: { listing: Listing; candidate?: Candidate; merchant?: boolean }) {
  const source = verification(listing)
  const shipping = formatMoney(listing.shipping, listing.currency)
  return (
    <tr className={merchant ? 'bg-accent-soft/60 align-top [&>td]:px-3.5 [&>td]:py-2.5' : 'align-top [&>td]:px-3.5 [&>td]:py-2.5'}>
      <td>
        <span className="font-semibold">{listing.seller || 'Unknown seller'}</span>
        {merchant && <span className="ml-1.5 text-xs text-ink-2">This merchant</span>}
        <span className="block text-xs">
          <SourceLink url={listing.final_url ?? listing.url}>{hostOf(listing.final_url ?? listing.url) ?? 'No page'}</SourceLink>
        </span>
      </td>
      <td className="tabular text-right font-semibold whitespace-nowrap">{formatMoney(listing.price, listing.currency) ?? 'Unknown'}</td>
      <td className="whitespace-nowrap">{candidate ? (formatDelta(candidate.percent_delta)?.text ?? 'Unknown') : <span className="text-ink-3">Baseline</span>}</td>
      <td className="whitespace-nowrap">{shipping ? (Number(listing.shipping) === 0 ? 'Free' : shipping) : 'Not stated'}</td>
      <td>
        {VERIFICATION_LABEL[source]}
        {candidate && <span className="block text-xs text-ink-3">{priceReason(candidate.reason)}</span>}
      </td>
      <td>
        {listing.evidence_id ? <EvidenceRef specialist="pricing" id={listing.evidence_id} /> : <span className="text-xs text-ink-3">{listing.quoted_at ? `Quoted ${formatDateTime(listing.quoted_at)}` : 'No screenshot'}</span>}
      </td>
    </tr>
  )
}

function Held({ title, note, items }: { title: string; note: string; items: Candidate[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3>{title} ({items.length})</h3>
      <p className="mb-2 text-ink-2">{note}</p>
      <ul className="divide-y divide-line rounded-md border border-dashed border-line-2">
        {items.map(({ listing, reason }, i) => {
          const source = verification(listing)
          const price = formatMoney(listing.price, listing.currency)
          return (
            <li key={i} className="grid items-start gap-x-4 gap-y-1 px-3.5 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
              <span className="min-w-0">
                <span className="font-medium">{listing.seller || 'Unknown seller'}</span>
                <span className="block text-xs break-words text-ink-2">{listing.product?.name || 'Item not identified'}</span>
                <SourceLink url={listing.final_url ?? listing.url}>{hostOf(listing.final_url ?? listing.url) ?? 'No page'}</SourceLink>
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{priceReason(reason)}</span>
                <span className="text-xs text-ink-2">
                  {[...new Set([...(listing.issues ?? []), ...(listing.restrictions ?? [])])].filter((x) => x !== reason).map(priceReason).join('. ')}
                </span>
                {listing.product?.condition && <span className="block text-xs text-ink-2">Listed as {listing.product.condition.toLowerCase()}</span>}
              </span>
              <span className="flex flex-col items-start gap-1 sm:items-end">
                <span className="tabular text-ink-2">{price ? (source === 'page' || source === 'feed' ? price : `${price}, unverified`) : 'No price'}</span>
                {listing.evidence_id ? <EvidenceRef specialist="pricing" id={listing.evidence_id} /> : <Tag>{VERIFICATION_LABEL[source]}</Tag>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

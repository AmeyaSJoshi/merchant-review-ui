/**
 * Wire types for the backend's v2 contract (examples/investigation/run.schema.json).
 * Prices are decimal strings. `null` always means "unavailable", never zero.
 */
export type RunStatus = 'queued' | 'running' | 'completed' | 'partial' | 'failed' | 'cancelled'
export type ProgressState = RunStatus | 'unavailable' | 'not-applicable' | 'timeout'
export type BusinessType = 'unknown' | 'retail' | 'subscription' | 'service'

export interface UrlInput {
  url: string
  merchant_name?: string
  location?: string
  business_type?: BusinessType
  product_urls?: string[]
  competitor_urls?: string[]
  review_urls?: string[]
  search?: boolean
}

export interface RunRequest {
  public_entry?: string | null
  search?: boolean
  mode?: 'live' | 'replay'
  merchant_name: string
  storefront_url: string
  location?: string | null
  business_type?: BusinessType
  case_id?: string | null
  product_urls?: string[]
  competitor_urls?: string[]
  review_urls?: string[]
  screenshot_ids?: string[]
  seller_review_url?: string | null
}

export interface Progress {
  state?: ProgressState
  detail?: string
}

export interface Run {
  schema_version?: string
  run_id: string
  request: RunRequest
  created_at: string
  updated_at: string
  status: RunStatus
  progress: Record<string, Progress>
  result?: Result | null
  error?: string | null
}

export interface HistoryItem {
  run_id: string
  merchant_name: string
  status: RunStatus
  created_at: string
  updated_at: string
  mode: 'live' | 'replay'
}

export interface HistoryPage {
  items: HistoryItem[]
  next_offset: number | null
}

export interface HistoryFilters {
  merchant?: string
  status?: RunStatus
  since?: string
  until?: string
  limit?: number
  offset?: number
}

export type Specialist = 'website' | 'pricing' | 'reviews' | 'seller' | 'images'

export interface EvidenceEntry {
  specialist: Specialist
  local_id: string
  source_url: string
  final_url: string | null
  captured_at: string
  sha256: string
  kind: 'browser' | 'operator' | 'api'
  mime: 'image/png' | 'image/jpeg'
  duplicate_of?: string | null
}

export interface Citation {
  evidence_id: string
  review_id: string
  quote: string
  role: 'support' | 'counter'
}

export type Basis =
  | 'merchant-statements'
  | 'customer-allegations'
  | 'observed-prices'
  | 'potential-contradiction'
  | 'positive-evidence'
  | 'open-question'

export interface Relationship {
  citations?: Citation[]
  code: string
  title: string
  explanation: string
  basis: Basis
  relevance: string
  evidence_ids: string[]
  counterevidence?: string[]
  limitation: string
  question: string
}

export interface Result {
  environment: 'synthetic' | 'live'
  seller: string | null
  checkout: string | null
  identity_basis: string[]
  executive_summary: string
  coverage: Record<string, string>
  limitations: string[]
  questions: string[]
  decisions: string[]
  synthesis?: { lead: string; question_for: string; connect_to?: string | null } | null
  website?: WebsiteReport | null
  pricing?: PriceReport | null
  reviews?: ReviewReport | null
  seller_reviews?: ReviewReport | null
  approved_images?: ReviewReport | null
  relationships: Relationship[]
  evidence: Record<string, EvidenceEntry>
  usage?: {
    mode?: 'deterministic' | 'local-assisted' | 'fallback'
    documents?: number
    search_calls?: number
    seconds?: number
    specialist_seconds?: Record<string, number>
  }
}

export interface Visit {
  purpose: string
  side?: string
  link_text?: string | null
  linked_from: string | null
  target: string | null
  hops?: { url: string; status: number }[]
  final_url?: string | null
  stopped_before?: string | null
  outcome?: string
  evidence_ids?: string[]
}

export interface PolicyFinding {
  side: 'storefront' | 'destination'
  scope: string
  field: string
  value: string
  excerpt: string
  evidence_id: string
}

export interface Proof {
  source_url: string
  final_url: string | null
  captured_at: string
  capture_status: 'observed' | 'blocked' | 'unavailable'
  excerpt: string | null
  platform?: string
}

export interface WebsiteReport {
  visits: Visit[]
  findings: PolicyFinding[]
  destination_domain: string | null
  handoff:
    | 'unresolved'
    | 'hosted-payment'
    | 'marketplace'
    | 'different-seller'
    | 'same-seller'
    | 'unknown'
  comparison: {
    outcome: 'possible-conflict' | 'consistent' | 'exception' | 'unresolved'
    reason: string
    evidence_ids: string[]
  }
  gaps: string[]
  questions: string[]
  evidence: Record<string, Proof>
}

export interface Listing {
  url: string | null
  final_url?: string | null
  source?: 'browser' | 'api' | 'lead' | 'unavailable'
  origin?: string
  product?: Record<string, string>
  seller?: string
  quoted_at?: string | null
  price?: string | null
  currency?: string
  shipping?: string | null
  available?: boolean | null
  restrictions?: string[]
  issues?: string[]
  evidence_id?: string | null
}

export interface Candidate {
  listing: Listing
  status: 'accepted' | 'rejected' | 'uncertain'
  reason: string
  item_delta?: string | null
  /** Merchant price relative to this seller's price. */
  percent_delta?: string | null
  delivered_delta?: string | null
}

export interface ProductComparison {
  api_only?: {
    provider?: string
    currency?: string
    sellers: string[]
    median: string
    deviation_percent: string
  } | null
  merchant: Listing
  candidates: Candidate[]
  metrics: {
    sellers: number
    threshold_percent: string
    low?: string | null
    high?: string | null
    median?: string | null
    absolute_delta?: string | null
    deviation_percent?: string | null
    review_price?: boolean | null
  }
  pricing: { coverage: string; reason_codes: string[] }
}

export interface PriceReport {
  products: ProductComparison[]
  visits: Visit[]
  searches: string[]
  gaps: string[]
  pending_urls?: string[]
}

export type Resolution = 'resolved' | 'unresolved' | 'unknown' | 'mixed' | 'not-applicable'

export interface Incident {
  category: string
  subject: string
  quote: string
  status: 'resolved' | 'unresolved' | 'unknown'
  remedy?: string | null
  support?: 'rules' | 'model' | 'both'
}

export interface ReviewRecord {
  review_id: string
  source_id?: string | null
  evidence_id: string
  box: number[]
  body: string
  kind: string
  origin: 'browser-text' | 'local-ocr' | 'api-text'
  sample?: 'general' | 'targeted'
  posted?: string | null
  date_label?: string | null
  rating?: number | null
  response?: string | null
  status?: 'included' | 'duplicate' | 'possible-duplicate' | 'out-of-scope'
  duplicate_of?: string | null
  resolution?: Resolution
  findings?: { category: string; quote: string; basis: string }[]
  incidents?: Incident[]
  disagreements?: string[]
}

export interface ReviewReport {
  attempts: {
    via: string
    url?: string | null
    sample?: string
    status?: string
    identity?: string
    kind?: string
    located?: number
    incomplete?: number
  }[]
  reviews: {
    coverage: string
    reason_codes: string[]
    written_count: number | null
    complaint_count: number | null
  }
  records: ReviewRecord[]
  summary: {
    raw: number
    unique: number
    excluded_duplicates: number
    uncertain_duplicates: number
    out_of_scope: number
    ratings: Record<string, number>
    date_range: string[]
    supporting_reviews: Record<string, string[]>
    category_counts: Record<string, number>
    recurring: string[]
    incident_counts?: Record<string, number>
    resolution_counts: Record<string, number>
    mixed: string[]
    targeted: number
    questions: string[]
  }
  evidence: Record<string, Proof>
  gaps: string[]
  limitations: string[]
}

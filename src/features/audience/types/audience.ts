/**
 * Audience (FE-AUD-01). Typed from the back-end, not from the prototype:
 * `subscription/audience.service.ts` (`AudienceItem`, `AudienceSummary`,
 * `BlockedItem`), `dto/audience-query.dto.ts`, `dto/blocked-query.dto.ts`
 * and `dto/follow.dto.ts` (`BlockDto`). Never an email (FQ-45 (a)).
 */

/** `AUDIENCE_SOURCES`. */
export const AUDIENCE_SOURCES = ['paid', 'free'] as const
export type AudienceSource = (typeof AUDIENCE_SOURCES)[number]

/** `AUDIENCE_STATUSES`: no "failed payment" (FQ-45 (c)). */
export const AUDIENCE_STATUSES = [
  'active',
  'cancelled',
  'expired',
  'follower',
] as const
export type AudienceStatus = (typeof AUDIENCE_STATUSES)[number]

/** `AUDIENCE_SORTS`; `price` is the design's "pledge". */
export const AUDIENCE_SORTS = ['ltv', 'price', 'newest', 'expiry'] as const
export type AudienceSort = (typeof AUDIENCE_SORTS)[number]

/** `MemberIdentity` (Q-63): what the page owner is shown of a person. */
export type MemberIdentity = {
  id: number
  alias: string | null
  avatar: string | null
  /** `null` until the person gives one, and for a deleted account. */
  displayName: string | null
}

/** `AudienceItem`: one row per person. */
export type AudienceMember = {
  member: MemberIdentity
  source: AudienceSource
  status: AudienceStatus
  /** Follows the page now; a lapsed member can. */
  following: boolean
  /** Blocked by the owner; only a member can be listed blocked. */
  blocked: boolean
  tier: { id: number; title: string } | null
  /** The membership's price snapshot, integer Toman. */
  priceToman: number | null
  /** Net of this person's paid payments to the page, all time. */
  ltvToman: number
  /** ISO timestamp. */
  joinedAt: string
  endsAt: string | null
}

/** `AudienceSummary` (`GET /subscription/audience/summary`). */
export type AudienceSummary = {
  payingCount: number
  paidCount: number
  totalLtvToman: number
  /** `null` while nobody has paid. */
  averageLtvToman: number | null
  churn: {
    windowDays: number
    /** A decimal string such as `"12.50"`; `null` when `base` is 0. */
    ratePercent: string | null
    lapsed: number
    base: number
  }
  followerCount: number
}

/** `BlockedItem` (`GET /subscription/block`). No email, no source. */
export type BlockedMember = {
  member: MemberIdentity
  reason: string | null
  /** ISO timestamp. */
  blockedAt: string
  /** A membership of the page that still entitles them (Q-23). */
  membership: { status: 'active' | 'cancelled'; endsAt: string } | null
}

export type Page<T> = {
  items: T[]
  total: number
  /** The next page number, or `null` on the last page. */
  nextPage: number | null
}

/**
 * The filters `GET /subscription/audience` takes; each is optional and they
 * combine with AND. `tierId` is a tier id or `none` (people with no tier).
 */
export type AudienceFilters = {
  q?: string
  source?: AudienceSource
  status?: AudienceStatus
  tierId?: number | 'none'
  newThisMonth?: boolean
  sort: AudienceSort
}

/** `BlockDto`: an account id and an optional reason (≤ 200). */
export type BlockPayload = { userId: number; blockReason?: string }

/** `window` of `GET /subscription/audience/metrics` (BE-SUBS-16). */
export const METRICS_WINDOWS = ['30d', '90d', '6m', 'year'] as const
export type MetricsWindow = (typeof METRICS_WINDOWS)[number]

/** `period`, the series bucket of the same route. */
export const METRICS_PERIODS = ['day', 'week', 'month'] as const
export type MetricsPeriod = (typeof METRICS_PERIODS)[number]

export type MetricsCounts = { active: number; new: number; cancelled: number }

export type AudienceMetrics = {
  timeZone: string
  /** `new` and `cancelled` are over the window; `active` is now. */
  totals: MetricsCounts
  series: {
    period: MetricsPeriod
    /** Oldest first; empty buckets are zeros. */
    buckets: (MetricsCounts & { startsAt: string })[]
  }
}

/** `GET /subscription/audience/tiers`: the page's live tiers. */
export type AudienceTiers = {
  items: {
    tier: { id: number; title: string; priceToman: number }
    activeCount: number
    /** A decimal string; `null` when nobody is counted. */
    sharePercent: string | null
  }[]
  /** Unblocked followers holding no current membership. */
  noTierCount: number
  totalCount: number
}

export const TIER_CHANGE_KINDS = ['upgrade', 'downgrade'] as const

/** One applied change of `GET /subscription/audience/tier-changes`. */
export type TierChange = {
  member: MemberIdentity
  kind: (typeof TIER_CHANGE_KINDS)[number]
  fromTier: { id: number; title: string }
  toTier: { id: number; title: string }
  /** Signed integer Toman; `null` without a previous price. */
  deltaToman: number | null
  at: string
}

export type TierChanges = {
  items: TierChange[]
  /** Over the whole window of days; `net` = upgrades − downgrades. */
  summary: { upgrades: number; downgrades: number; net: number }
}

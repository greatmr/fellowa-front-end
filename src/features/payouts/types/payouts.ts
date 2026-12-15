/**
 * Payouts (FE-PAYOUT-01 Part A). Typed from the back-end, not from the
 * prototype: `payout-view.ts` (`PayoutView`), `payout-request.service.ts`
 * (`WithdrawalStatus`) and the user module's `PaymentInfo`
 * (`GET /user/payment`). Only the fields this screen uses.
 */

/** `PayoutStatus`. Only `requested` is ever written by the API (Q-03). */
export const PAYOUT_STATUSES = [
  'requested',
  'approved',
  'rejected',
  'paid',
  'on_hold',
] as const
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number]

/** `PayoutView`: never the full Sheba, only its last four digits (Q-33). */
export type Payout = {
  id: number
  status: PayoutStatus
  /** Integer Toman resolved by the back-end: the whole balance at request. */
  amountToman: number
  /** ISO timestamp. */
  requestedAt: string
  bankReference: string | null
  shebaLast4: string
}

/**
 * Why `POST /payouts/withdrawals` would be refused now (DP-36 §11), in the
 * order the back-end checks (BE-PAY-14): no page, O-8 unset, method, an open
 * payout, the minimum.
 */
export const PAYOUT_REFUSALS = [
  'PAYOUTS_PAGE_REQUIRED',
  'INTEGRATION_NOT_CONFIGURED',
  'PAYOUTS_METHOD_REQUIRED',
  'PAYOUTS_OPEN_PAYOUT',
  'PAYOUTS_BELOW_MINIMUM',
] as const
export type PayoutRefusal = (typeof PAYOUT_REFUSALS)[number]

/**
 * `GET /payouts/withdrawals/status` (O-8, DP-36 §11). Always 200 since
 * BE-PAY-14: `hasPage` says whether the account has a page, and the three O-8
 * figures are `null` — never a default — while their server setting is unset.
 */
export type WithdrawalStatus = {
  hasPage: boolean
  /** Withdrawable now: paid, verified and past the hold, less open payouts. */
  balance: number | null
  minimumPayoutToman: number | null
  holdDays: number | null
  /** `INTEGRATION_NOT_CONFIGURED` while the hold or the minimum is unset. */
  unavailable: 'INTEGRATION_NOT_CONFIGURED' | null
  hasPayoutMethod: boolean
  openPayout: Payout | null
  refusal: PayoutRefusal | null
  /** The sum of the page's `paid` payouts, all time (BE-PAY-13). */
  paidOutTotalToman: number
}

/** `GET /user/payment` (`PaymentInfo`); `null` when none is saved (404). */
export type PaymentMethod = {
  /** Masked by the back-end: `********************1234`. */
  ibanNumber: string
  holderName: string
  /** Set only by a back-office process (Q-75); cleared by every save. */
  verifiedAt: string | null
}

/** `UpdatePaymentDto`: the 24 digits after `IR`, and the holder's name. */
export type UpdatePaymentPayload = {
  ibanNumber: string
  holderName: string
}

// ---- Earnings (BE-PAY-11: `earnings.service.ts`) ---------------------------

/** `EARNINGS_PERIODS` (`dto/earnings-query.dto.ts`). */
export const EARNINGS_PERIODS = ['day', 'week', 'month'] as const
export type EarningsPeriod = (typeof EARNINGS_PERIODS)[number]

/** `EARNING_KINDS`, in the back-end's order. */
export const EARNING_KINDS = ['purchase', 'renewal', 'upgrade'] as const
export type EarningKind = (typeof EARNING_KINDS)[number]

/** `EarningsTotals`: integer Toman summed by the back-end, and a count. */
export type EarningsTotals = {
  grossToman: number
  platformFeeToman: number
  gatewayFeeToman: number
  netToman: number
  count: number
}

/** `EarningsSummary` (`GET /payouts/earnings`), the fields this page shows. */
export type EarningsSummary = {
  /** False for an account with no page: every figure is then a zero (BE-PAY-14). */
  hasPage: boolean
  /** `"Asia/Tehran"`: the zone every bucket boundary is drawn in. */
  timeZone: string
  month: EarningsTotals & { startsAt: string; endsAt: string }
  /** Every paid payment of the page (BE-PAY-12). */
  allTime: {
    grossToman: number
    netToman: number
    count: number
    /** Rounded by the back-end; `null` with no payment. */
    averageGrossToman: number | null
  }
  /** Always the three kinds, in `EARNING_KINDS` order, zeros included. */
  sources: (EarningsTotals & {
    kind: EarningKind
    /** Share of the month's gross, `"33.33"`; `null` when it has none. */
    sharePercent: string | null
  })[]
  mrrToman: number
  activeMemberships: number
  fees: {
    /** Decimal strings as configured (`"10"`, `"1.5"`); `null` when unset (O-1). */
    platformPercent: string | null
    gatewayPercent: string | null
    /** The split of a 100,000 Toman payment; `null` unless both rates are set. */
    example: Omit<EarningsTotals, 'count'> | null
  }
  series: {
    period: EarningsPeriod
    /** Oldest first, ending with the bucket that holds now; empty ones as zeros. */
    buckets: { startsAt: string; grossToman: number; count: number }[]
  }
}

/** `EarningView` (`GET /payouts/earnings/payments`): no email, phone or buyer id. */
export type Earning = {
  id: number
  kind: EarningKind
  buyer: {
    displayName: string
    alias: string | null
    /** Absolute URL, or `null` without a published page. */
    avatar: string | null
  }
  tier: { id: number; title: string } | null
  grossToman: number
  platformFeeToman: number
  gatewayFeeToman: number
  /** Platform plus gateway fee as stored, added by the back-end. */
  feesToman: number
  netToman: number
  verifiedAt: string
}

export type EarningsPage = {
  items: Earning[]
  total: number
  /** The next page number, or `null` on the last page. */
  nextPage: number | null
}

/** The timeframe, period and access menus of the post insights (BE-CONT-18). */
export const INSIGHTS_WINDOWS = ['30d', '90d', '6m', 'year'] as const
export type InsightsWindow = (typeof INSIGHTS_WINDOWS)[number]

export const INSIGHTS_PERIODS = ['day', 'week', 'month'] as const
export type InsightsPeriod = (typeof INSIGHTS_PERIODS)[number]

export const INSIGHTS_ACCESS = ['all', 'free', 'members', 'draft'] as const
export type InsightsAccess = (typeof INSIGHTS_ACCESS)[number]

/**
 * `GET /content/insights`, the fields the tab shows. `viewers` is the sum of
 * each post's daily unique signed-in viewers, not distinct people.
 */
export type PostInsights = {
  timeZone: string
  totals: { views: number; viewers: number; publishedCount: number }
  series: {
    period: InsightsPeriod
    buckets: { startsAt: string; views: number; viewers: number }[]
  }
}

/** One row of `GET /content/insights/posts`. */
export type PostInsightRow = {
  post: {
    id: number
    title: string | null
    status: string
    publishedAt: string | null
  }
  access: 'free' | 'members'
  views: number
  viewers: number
  likes: number
}

export type PostInsightsPage = {
  items: PostInsightRow[]
  total: number
  nextPage: number | null
}

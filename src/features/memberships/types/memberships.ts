/**
 * The supporter's side (FE-SUP-01). Typed from the back-end, not from the
 * prototype: `subscription/supporter-memberships.service.ts`
 * (`SupporterMembershipItem`, `SupporterMembershipsSummary`),
 * `dto/memberships-query.dto.ts`, `membership-cancel.service.ts` and
 * `payouts/payment-history.service.ts` (`PaymentHistoryItem`, BE-PAY-13).
 * Only the fields the screen uses.
 */

/** `SUPPORTER_MEMBERSHIP_STATUSES`: no pending or failed checkout. */
export const SUPPORTER_MEMBERSHIP_STATUSES = [
  'active',
  'cancelled',
  'expired',
] as const
export type SupporterMembershipStatus =
  (typeof SUPPORTER_MEMBERSHIP_STATUSES)[number]

/**
 * `PublicPageCard`: all three are `null` when the page is unpublished or its
 * owner's account is deleted (C-16). `pageName` is the page's public name
 * (FQ-17), never the owner's account name.
 */
export type MembershipPage = {
  alias: string | null
  pageName: string | null
  avatar: string | null
}

/** `SupporterMembershipItem`. */
export type SupporterMembership = {
  /** The id `POST /subscription/memberships/:id/*` takes. */
  id: number
  page: MembershipPage
  tier: { id: number; title: string }
  /** The price snapshot copied at checkout, integer Toman. */
  priceToman: number
  status: SupporterMembershipStatus
  /** ISO timestamp. */
  startedAt: string
  /** ISO timestamp; `null` only on a legacy row. */
  endsAt: string | null
}

/** `GET /subscription/memberships/summary`: summed in SQL. */
export type MembershipsSummary = {
  activeCount: number
  /** What the active memberships renew at, per period, integer Toman. */
  activeTotalToman: number
  /** `null` with no active membership. */
  averageToman: number | null
  /** The active membership whose period ends soonest. */
  nextRenewal: {
    endsAt: string
    page: MembershipPage
    tier: { id: number; title: string }
  } | null
}

/** `POST /subscription/memberships/:id/cancel` [PROP]. */
export type CancelledMembership = {
  id: number
  status: SupporterMembershipStatus
  cancelledAt: string | null
  endsAt: string | null
}

/** The two lists `GET /payouts/history?status=` answers (BE-PAY-13). */
export const PAYMENT_STATUSES = ['paid', 'failed'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

/** `EarningKind` as the payer's history carries it, in the back-end's order. */
export const PAYMENT_KINDS = ['purchase', 'renewal', 'upgrade'] as const
export type PaymentKind = (typeof PAYMENT_KINDS)[number]

/**
 * `PaymentHistoryItem` from `GET /payouts/history`, newest first. `price` is
 * the legacy string of the integer gross Toman; it is read as an integer here,
 * never computed.
 */
export type SupporterPayment = {
  id: number
  /** The tier the payment bought (`tireId`); `null` with no membership. */
  tierId: number | null
  status: PaymentStatus
  kind: PaymentKind
  /** The page paid; `null` when it is unpublished or its account deleted. */
  page: MembershipPage | null
  amountToman: number
  trackingCode: string | null
  /** ISO timestamp of the verification; `null` on a failed payment. */
  paidAt: string | null
  /** ISO timestamp. */
  createdAt: string
}

/** `GET /payouts/history/summary`: the caller's paid payments, all time. */
export type PaymentSummary = {
  paidCount: number
  paidTotalToman: number
}

export type Page<T> = {
  items: T[]
  total: number
  /** The next page number, or `null` on the last page. */
  nextPage: number | null
}

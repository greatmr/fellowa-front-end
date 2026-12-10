/**
 * The supporter's side (FE-SUP-01). Typed from the back-end, not from the
 * prototype: `subscription/supporter-memberships.service.ts`
 * (`SupporterMembershipItem`, `SupporterMembershipsSummary`),
 * `dto/memberships-query.dto.ts`, `membership-cancel.service.ts` and
 * `payouts/payment-view.ts` (`PaymentView`). Only the fields the screen uses.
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
}

/** `POST /subscription/memberships/:id/cancel` [PROP]. */
export type CancelledMembership = {
  id: number
  status: SupporterMembershipStatus
  cancelledAt: string | null
  endsAt: string | null
}

/**
 * `PaymentView` from `GET /payouts/history`: the caller's paid payments,
 * newest first. `price` is the legacy string of the integer gross Toman; it
 * is read as an integer here, never computed. No page and no kind are on the
 * view: every payment is for a membership (purchase, renewal or upgrade).
 */
export type SupporterPayment = {
  id: number
  /** The tier the payment bought (`tireId`); `null` with no membership. */
  tierId: number | null
  amountToman: number
  trackingCode: string | null
  /** ISO timestamp of the verification; `null` would be a contract defect. */
  paidAt: string | null
  /** ISO timestamp. */
  createdAt: string
}

export type Page<T> = {
  items: T[]
  total: number
  /** The next page number, or `null` on the last page. */
  nextPage: number | null
}

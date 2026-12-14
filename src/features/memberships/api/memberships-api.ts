import 'server-only'

import {
  MAX_PAGE_SIZE,
  parseCancelledMembership,
  parseMembershipsPage,
  parseMembershipsSummary,
  parsePaymentHistory,
  parsePaymentSummary,
} from '@/features/memberships/schemas/memberships'
import type {
  CancelledMembership,
  MembershipsSummary,
  Page,
  PaymentStatus,
  PaymentSummary,
  SupporterMembership,
  SupporterPayment,
} from '@/features/memberships/types/memberships'
import { apiGet, apiPost, withBearer } from '@/lib/api/client'

/**
 * The memberships side only: these routes answer a missing or other
 * `context` with 400 `INVALID_CONTEXT` (Q-55), never a session mode.
 */
const CONTEXT = { context: 'memberships' } as const

/**
 * `GET /subscription/memberships?context=memberships` (BE-SUBS-15): the
 * caller's own rows, from the token; active, then cancelled, then expired.
 * One page of the largest size the route takes: the design lists them all
 * and has no "load more". `q` (BE-SUBS-17) matches the page's name or
 * username, or the tier title.
 */
export async function listMemberships(
  token: string,
  q: string
): Promise<Page<SupporterMembership>> {
  return parseMembershipsPage(
    await apiGet<unknown>('/subscription/memberships', {
      ...withBearer(token),
      params: {
        ...CONTEXT,
        page: 1,
        pageSize: MAX_PAGE_SIZE,
        ...(q ? { q } : {}),
      },
    })
  )
}

/** `GET /subscription/memberships/summary?context=memberships`: SQL sums. */
export async function getMembershipsSummary(
  token: string
): Promise<MembershipsSummary> {
  return parseMembershipsSummary(
    await apiGet<unknown>('/subscription/memberships/summary', {
      ...withBearer(token),
      params: CONTEXT,
    })
  )
}

/** `GET /payouts/history?status=`: the caller's payments, newest first. */
export async function listPaymentHistory(
  token: string,
  status: PaymentStatus
): Promise<SupporterPayment[]> {
  return parsePaymentHistory(
    await apiGet<unknown>('/payouts/history', {
      ...withBearer(token),
      params: { status },
    })
  )
}

/** `GET /payouts/history/summary`: the paid count and total, summed in SQL. */
export async function getPaymentSummary(
  token: string
): Promise<PaymentSummary> {
  return parsePaymentSummary(
    await apiGet<unknown>('/payouts/history/summary', withBearer(token))
  )
}

/**
 * `POST /subscription/memberships/:id/cancel` (BE-SUBS-03): cancels at the
 * end of the period, idempotent; the member keeps access until `endsAt`.
 * No reason is sent: the design asks for none.
 */
export async function cancelMembership(
  token: string,
  membershipId: number
): Promise<CancelledMembership> {
  return parseCancelledMembership(
    await apiPost<unknown, Record<string, never>>(
      `/subscription/memberships/${membershipId}/cancel`,
      {},
      withBearer(token)
    )
  )
}

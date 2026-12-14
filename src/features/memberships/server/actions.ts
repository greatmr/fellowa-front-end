'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import {
  cancelMembership,
  getMembershipsSummary,
  getPaymentSummary,
  listMemberships,
  listPaymentHistory,
} from '@/features/memberships/api/memberships-api'
import {
  InvalidMembershipsResponseError,
  membershipIdSchema,
  membershipSearchSchema,
  paymentStatusSchema,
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
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

/**
 * My memberships and payments (FE-SUP-01): every read and write is the
 * signed-in account's own — the back-end takes the person from the token.
 * Each action checks the origin and the session it rendered for.
 */
async function withToken<T>(
  viewerId: number,
  operation: (token: string) => Promise<T>
): Promise<ApiActionResult<T>> {
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => operation(token.data),
    (error) =>
      error instanceof InvalidMembershipsResponseError
        ? { code: 'INVALID_MEMBERSHIPS_RESPONSE' }
        : undefined
  )
}

export async function listMembershipsAction(
  viewerId: number,
  q: string
): Promise<ApiActionResult<Page<SupporterMembership>>> {
  const parsed = membershipSearchSchema.safeParse(q)
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  return withToken(viewerId, (token) => listMemberships(token, parsed.data))
}

export async function getMembershipsSummaryAction(
  viewerId: number
): Promise<ApiActionResult<MembershipsSummary>> {
  return withToken(viewerId, getMembershipsSummary)
}

export async function listPaymentHistoryAction(
  viewerId: number,
  status: PaymentStatus
): Promise<ApiActionResult<SupporterPayment[]>> {
  const parsed = paymentStatusSchema.safeParse(status)
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  return withToken(viewerId, (token) => listPaymentHistory(token, parsed.data))
}

export async function getPaymentSummaryAction(
  viewerId: number
): Promise<ApiActionResult<PaymentSummary>> {
  return withToken(viewerId, getPaymentSummary)
}

export async function cancelMembershipAction(
  viewerId: number,
  membershipId: number
): Promise<ApiActionResult<CancelledMembership>> {
  const parsed = membershipIdSchema.safeParse(membershipId)
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  return withToken(viewerId, (token) => cancelMembership(token, parsed.data))
}

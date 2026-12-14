'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import {
  getEarnings,
  getPaymentMethod,
  getPostInsights,
  listPostInsights,
  getWithdrawalStatus,
  listEarnings,
  listWithdrawals,
  requestWithdrawal,
  updatePaymentMethod,
} from '@/features/payouts/api/payouts-api'
import {
  earningsPageNumberSchema,
  earningsPeriodSchema,
  earningsQuerySchema,
  insightsListRequestSchema,
  insightsRequestSchema,
  InvalidPayoutsResponseError,
  updatePaymentPayloadSchema,
} from '@/features/payouts/schemas/payouts'
import type {
  EarningsPage,
  EarningsPeriod,
  EarningsSummary,
  InsightsAccess,
  InsightsPeriod,
  InsightsWindow,
  PaymentMethod,
  Payout,
  PostInsights,
  PostInsightsPage,
  UpdatePaymentPayload,
  WithdrawalStatusResult,
} from '@/features/payouts/types/payouts'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

/**
 * Payouts (FE-PAYOUT-01): every read and write is the signed-in account's own
 * page — the back-end takes the page from the token. Each action checks the
 * origin and the session it rendered for (`authorizedViewerToken`).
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
      error instanceof InvalidPayoutsResponseError
        ? { code: 'INVALID_PAYOUTS_RESPONSE' }
        : undefined
  )
}

export async function getWithdrawalStatusAction(
  viewerId: number
): Promise<ApiActionResult<WithdrawalStatusResult>> {
  return withToken(viewerId, getWithdrawalStatus)
}

export async function listWithdrawalsAction(
  viewerId: number
): Promise<ApiActionResult<Payout[]>> {
  return withToken(viewerId, listWithdrawals)
}

export async function getPaymentMethodAction(
  viewerId: number
): Promise<ApiActionResult<PaymentMethod | null>> {
  return withToken(viewerId, getPaymentMethod)
}

/** No amount is accepted: the back-end requests the whole balance. */
export async function requestWithdrawalAction(
  viewerId: number
): Promise<ApiActionResult<Payout>> {
  return withToken(viewerId, requestWithdrawal)
}

export async function updatePaymentMethodAction(
  viewerId: number,
  input: UpdatePaymentPayload
): Promise<ApiActionResult<null>> {
  const parsed = updatePaymentPayloadSchema.safeParse(input)
  if (!parsed.success)
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  return withToken(viewerId, async (token) => {
    await updatePaymentMethod(token, parsed.data)
    return null
  })
}

export async function getEarningsAction(
  viewerId: number,
  period: EarningsPeriod
): Promise<ApiActionResult<EarningsSummary>> {
  const parsed = earningsPeriodSchema.safeParse(period)
  if (!parsed.success)
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  return withToken(viewerId, (token) => getEarnings(token, parsed.data))
}

export async function listEarningsAction(
  viewerId: number,
  page: number,
  q: string
): Promise<ApiActionResult<EarningsPage>> {
  const parsedPage = earningsPageNumberSchema.safeParse(page)
  const parsedQuery = earningsQuerySchema.safeParse(q)
  if (!parsedPage.success || !parsedQuery.success)
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  return withToken(viewerId, (token) =>
    listEarnings(token, parsedPage.data, parsedQuery.data)
  )
}

export async function getPostInsightsAction(
  viewerId: number,
  window: InsightsWindow,
  period: InsightsPeriod
): Promise<ApiActionResult<PostInsights>> {
  const parsed = insightsRequestSchema.safeParse({ window, period })
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  return withToken(viewerId, (token) =>
    getPostInsights(token, parsed.data.window, parsed.data.period)
  )
}

export async function listPostInsightsAction(
  viewerId: number,
  window: InsightsWindow,
  access: InsightsAccess,
  page: number
): Promise<ApiActionResult<PostInsightsPage>> {
  const parsed = insightsListRequestSchema.safeParse({ window, access, page })
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  return withToken(viewerId, (token) =>
    listPostInsights(
      token,
      parsed.data.window,
      parsed.data.access,
      parsed.data.page
    )
  )
}

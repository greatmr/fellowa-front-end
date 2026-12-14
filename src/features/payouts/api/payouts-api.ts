import 'server-only'

import {
  parseEarningsPage,
  parseEarningsSummary,
  parsePaymentMethod,
  parsePostInsights,
  parsePostInsightsPage,
  parsePayout,
  parsePayouts,
  parseWithdrawalStatus,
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
import { apiGet, apiPost, apiPut, withBearer } from '@/lib/api/client'
import { ApiError } from '@/lib/api/errors'

/**
 * `GET /payouts/withdrawals/status` (BE-PAY-08). 503
 * `INTEGRATION_NOT_CONFIGURED` means the server has no minimum payout or hold
 * period yet: the screen says payouts are unavailable instead of failing.
 */
export async function getWithdrawalStatus(
  token: string
): Promise<WithdrawalStatusResult> {
  try {
    return {
      kind: 'ready',
      status: parseWithdrawalStatus(
        await apiGet<unknown>('/payouts/withdrawals/status', withBearer(token))
      ),
    }
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 503 &&
      error.code === 'INTEGRATION_NOT_CONFIGURED'
    ) {
      return { kind: 'unavailable' }
    }
    throw error
  }
}

/** `GET /payouts/withdrawals`: the page's payouts, newest first, unpaginated. */
export async function listWithdrawals(token: string): Promise<Payout[]> {
  return parsePayouts(
    await apiGet<unknown>('/payouts/withdrawals', withBearer(token))
  )
}

/**
 * `POST /payouts/withdrawals` with no body: the back-end takes the whole
 * withdrawable balance. No amount ever comes from here.
 */
export async function requestWithdrawal(token: string): Promise<Payout> {
  return parsePayout(
    await apiPost<unknown, undefined>(
      '/payouts/withdrawals',
      undefined,
      withBearer(token)
    )
  )
}

/** `GET /user/payment`; 404 `USER_PAYMENT_NOT_FOUND` is "none saved yet". */
export async function getPaymentMethod(
  token: string
): Promise<PaymentMethod | null> {
  try {
    return parsePaymentMethod(
      await apiGet<unknown>('/user/payment', withBearer(token))
    )
  } catch (error) {
    if (error instanceof ApiError && error.code === 'USER_PAYMENT_NOT_FOUND') {
      return null
    }
    throw error
  }
}

/**
 * `PUT /user/payment`. 409 `USER_PAYOUT_OPEN` while a payout is open (Q-76),
 * 400 `USER_ALIAS_REQUIRED` without a page, 503 `INTEGRATION_NOT_CONFIGURED`
 * without the server's encryption key. Every save clears `verifiedAt`.
 */
export async function updatePaymentMethod(
  token: string,
  payload: UpdatePaymentPayload
): Promise<void> {
  await apiPut<unknown, UpdatePaymentPayload>(
    '/user/payment',
    payload,
    withBearer(token)
  )
}

/**
 * `GET /payouts/earnings` (BE-PAY-11): this month's totals and sources, MRR,
 * the fees and a series by `period`. The bucket count is the back-end's
 * default (day 7, week 4, month 6), as many as the design's chart shows.
 */
export async function getEarnings(
  token: string,
  period: EarningsPeriod
): Promise<EarningsSummary> {
  return parseEarningsSummary(
    await apiGet<unknown>('/payouts/earnings', {
      ...withBearer(token),
      params: { period },
    })
  )
}

/**
 * `GET /payouts/earnings/payments`: paid payments, newest first, 20 a page.
 * `q` searches buyer name, alias and tier title (BE-PAY-12).
 */
export async function listEarnings(
  token: string,
  page: number,
  q: string
): Promise<EarningsPage> {
  return parseEarningsPage(
    await apiGet<unknown>('/payouts/earnings/payments', {
      ...withBearer(token),
      params: { page, q: q || undefined },
    })
  )
}

/** `GET /content/insights`: the caller's posts; up to an hour old. */
export async function getPostInsights(
  token: string,
  window: InsightsWindow,
  period: InsightsPeriod
): Promise<PostInsights> {
  return parsePostInsights(
    await apiGet<unknown>('/content/insights', {
      ...withBearer(token),
      params: { window, period },
    })
  )
}

/** `GET /content/insights/posts`: newest first, 20 a page. */
export async function listPostInsights(
  token: string,
  window: InsightsWindow,
  access: InsightsAccess,
  page: number
): Promise<PostInsightsPage> {
  return parsePostInsightsPage(
    await apiGet<unknown>('/content/insights/posts', {
      ...withBearer(token),
      params: { window, access, page },
    })
  )
}

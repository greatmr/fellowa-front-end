'use client'

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  getEarningsAction,
  getPaymentMethodAction,
  getPostInsightsAction,
  listPostInsightsAction,
  getWithdrawalStatusAction,
  listEarningsAction,
  listWithdrawalsAction,
  requestWithdrawalAction,
  updatePaymentMethodAction,
} from '@/features/payouts/server/actions'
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
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

export const payoutKeys = {
  all: ['payouts'] as const,
  status: (viewerId: number) => ['payouts', 'status', viewerId] as const,
  list: (viewerId: number) => ['payouts', 'list', viewerId] as const,
  method: (viewerId: number) => ['payouts', 'method', viewerId] as const,
  earnings: (viewerId: number, period: EarningsPeriod) =>
    ['payouts', 'earnings', viewerId, period] as const,
  earningsList: (viewerId: number, q: string) =>
    ['payouts', 'earnings-list', viewerId, q] as const,
  insights: (
    viewerId: number,
    window: InsightsWindow,
    period: InsightsPeriod
  ) => ['payouts', 'insights', viewerId, window, period] as const,
  insightsPosts: (
    viewerId: number,
    window: InsightsWindow,
    access: InsightsAccess
  ) => ['payouts', 'insights-posts', viewerId, window, access] as const,
  mutation: (name: string, viewerId: number) =>
    ['payouts', 'mutation', name, viewerId] as const,
}

export function useWithdrawalStatusQuery(viewerId: number) {
  return useQuery<WithdrawalStatusResult, ApiError>({
    queryKey: payoutKeys.status(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getWithdrawalStatusAction(viewerId)),
  })
}

export function useWithdrawalsQuery(viewerId: number) {
  return useQuery<Payout[], ApiError>({
    queryKey: payoutKeys.list(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await listWithdrawalsAction(viewerId)),
  })
}

export function usePaymentMethodQuery(viewerId: number) {
  return useQuery<PaymentMethod | null, ApiError>({
    queryKey: payoutKeys.method(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getPaymentMethodAction(viewerId)),
  })
}

/**
 * A request changes the balance, the open payout and the history. Whatever
 * it answers — a race lost with 409 included — the status is read again, so
 * the screen shows the server's state, never a guessed one.
 */
export function useRequestWithdrawalMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<Payout, ApiError, void>({
    mutationKey: payoutKeys.mutation('request', viewerId),
    mutationFn: async () =>
      unwrapApiActionResult(await requestWithdrawalAction(viewerId)),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: payoutKeys.status(viewerId),
        }),
        queryClient.invalidateQueries({ queryKey: payoutKeys.list(viewerId) }),
      ]),
  })
}

/** A saved method changes `hasPayoutMethod` and the refusal on the status. */
export function useUpdatePaymentMethodMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<null, ApiError, UpdatePaymentPayload>({
    mutationKey: payoutKeys.mutation('method', viewerId),
    mutationFn: async (payload) =>
      unwrapApiActionResult(await updatePaymentMethodAction(viewerId, payload)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: payoutKeys.method(viewerId),
        }),
        queryClient.invalidateQueries({
          queryKey: payoutKeys.status(viewerId),
        }),
      ]),
  })
}

/**
 * The earnings summary for one chart period. Switching the period keeps the
 * previous answer on screen until the new one arrives, so the page does not
 * fall back to its skeleton.
 */
export function useEarningsQuery(viewerId: number, period: EarningsPeriod) {
  return useQuery<EarningsSummary, ApiError>({
    queryKey: payoutKeys.earnings(viewerId, period),
    queryFn: async () =>
      unwrapApiActionResult(await getEarningsAction(viewerId, period)),
    placeholderData: keepPreviousData,
  })
}

/**
 * Paid payments matching `q`, page by page ("load more"), newest first. A new
 * search keeps the previous rows until its answer arrives.
 */
export function useEarningsListQuery(viewerId: number, q: string) {
  return useInfiniteQuery<
    EarningsPage,
    ApiError,
    { pages: EarningsPage[] },
    ReturnType<typeof payoutKeys.earningsList>,
    number
  >({
    queryKey: payoutKeys.earningsList(viewerId, q),
    queryFn: async ({ pageParam }) =>
      unwrapApiActionResult(await listEarningsAction(viewerId, pageParam, q)),
    placeholderData: keepPreviousData,
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
  })
}

/** Post views over a window; the previous answer stays while it changes. */
export function usePostInsightsQuery(
  viewerId: number,
  window: InsightsWindow,
  period: InsightsPeriod
) {
  return useQuery<PostInsights, ApiError>({
    queryKey: payoutKeys.insights(viewerId, window, period),
    queryFn: async () =>
      unwrapApiActionResult(
        await getPostInsightsAction(viewerId, window, period)
      ),
    placeholderData: keepPreviousData,
  })
}

/** The per-post figures, page by page ("load more"). */
export function usePostInsightsListQuery(
  viewerId: number,
  window: InsightsWindow,
  access: InsightsAccess,
  enabled = true
) {
  return useInfiniteQuery<
    PostInsightsPage,
    ApiError,
    { pages: PostInsightsPage[] },
    ReturnType<typeof payoutKeys.insightsPosts>,
    number
  >({
    queryKey: payoutKeys.insightsPosts(viewerId, window, access),
    queryFn: async ({ pageParam }) =>
      unwrapApiActionResult(
        await listPostInsightsAction(viewerId, window, access, pageParam)
      ),
    placeholderData: keepPreviousData,
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
    enabled,
  })
}

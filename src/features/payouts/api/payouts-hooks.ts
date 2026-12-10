'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  getPaymentMethodAction,
  getWithdrawalStatusAction,
  listWithdrawalsAction,
  requestWithdrawalAction,
  updatePaymentMethodAction,
} from '@/features/payouts/server/actions'
import type {
  PaymentMethod,
  Payout,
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

'use client'

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  cancelMembershipAction,
  getMembershipsSummaryAction,
  getPaymentSummaryAction,
  listMembershipsAction,
  listPaymentHistoryAction,
} from '@/features/memberships/server/actions'
import type {
  CancelledMembership,
  MembershipsSummary,
  Page,
  PaymentStatus,
  PaymentSummary,
  SupporterMembership,
  SupporterPayment,
} from '@/features/memberships/types/memberships'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

/**
 * `memberships` in every key: the supporter side of `?context=`, so it can
 * never share a cache entry with a page-side view of the same account.
 */
export const membershipKeys = {
  all: ['memberships'] as const,
  list: (viewerId: number, q: string) =>
    ['memberships', 'list', viewerId, 'memberships', q] as const,
  summary: (viewerId: number) =>
    ['memberships', 'summary', viewerId, 'memberships'] as const,
  payments: (viewerId: number, status: PaymentStatus) =>
    ['memberships', 'payments', viewerId, status] as const,
  paymentSummary: (viewerId: number) =>
    ['memberships', 'payment-summary', viewerId] as const,
  mutation: (name: string, viewerId: number) =>
    ['memberships', 'mutation', name, viewerId] as const,
}

/**
 * `fresh`: read again on every mount and keep nothing, for a screen that
 * must show what the server holds now (the payment result, FE-PAY-01).
 */
export type FreshOption = { fresh?: boolean }

const FRESH = { staleTime: 0, gcTime: 0, refetchOnMount: 'always' } as const

export function useMembershipsQuery(
  viewerId: number,
  {
    fresh = false,
    q = '',
    enabled = true,
  }: FreshOption & { q?: string; enabled?: boolean } = {}
) {
  return useQuery<Page<SupporterMembership>, ApiError>({
    queryKey: membershipKeys.list(viewerId, q),
    queryFn: async () =>
      unwrapApiActionResult(await listMembershipsAction(viewerId, q)),
    enabled,
    // A new search keeps the previous rows until its answer arrives.
    placeholderData: q ? keepPreviousData : undefined,
    ...(fresh ? FRESH : {}),
  })
}

export function useMembershipsSummaryQuery(viewerId: number) {
  return useQuery<MembershipsSummary, ApiError>({
    queryKey: membershipKeys.summary(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getMembershipsSummaryAction(viewerId)),
  })
}

export function usePaymentHistoryQuery(
  viewerId: number,
  {
    fresh = false,
    status = 'paid',
  }: FreshOption & { status?: PaymentStatus } = {}
) {
  return useQuery<SupporterPayment[], ApiError>({
    queryKey: membershipKeys.payments(viewerId, status),
    queryFn: async () =>
      unwrapApiActionResult(await listPaymentHistoryAction(viewerId, status)),
    ...(fresh ? FRESH : {}),
  })
}

export function usePaymentSummaryQuery(
  viewerId: number,
  { enabled = true }: { enabled?: boolean } = {}
) {
  return useQuery<PaymentSummary, ApiError>({
    queryKey: membershipKeys.paymentSummary(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getPaymentSummaryAction(viewerId)),
    enabled,
  })
}

/**
 * A cancellation changes the row's status and the summary: everything under
 * `memberships` is read again, never patched by hand.
 */
export function useCancelMembershipMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<CancelledMembership, ApiError, number>({
    mutationKey: membershipKeys.mutation('cancel', viewerId),
    mutationFn: async (membershipId) =>
      unwrapApiActionResult(
        await cancelMembershipAction(viewerId, membershipId)
      ),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: membershipKeys.all }),
  })
}

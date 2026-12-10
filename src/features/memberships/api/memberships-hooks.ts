'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  cancelMembershipAction,
  getMembershipsSummaryAction,
  listMembershipsAction,
  listPaymentHistoryAction,
} from '@/features/memberships/server/actions'
import type {
  CancelledMembership,
  MembershipsSummary,
  Page,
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
  list: (viewerId: number) =>
    ['memberships', 'list', viewerId, 'memberships'] as const,
  summary: (viewerId: number) =>
    ['memberships', 'summary', viewerId, 'memberships'] as const,
  payments: (viewerId: number) =>
    ['memberships', 'payments', viewerId] as const,
  mutation: (name: string, viewerId: number) =>
    ['memberships', 'mutation', name, viewerId] as const,
}

export function useMembershipsQuery(viewerId: number) {
  return useQuery<Page<SupporterMembership>, ApiError>({
    queryKey: membershipKeys.list(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await listMembershipsAction(viewerId)),
  })
}

export function useMembershipsSummaryQuery(viewerId: number) {
  return useQuery<MembershipsSummary, ApiError>({
    queryKey: membershipKeys.summary(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getMembershipsSummaryAction(viewerId)),
  })
}

export function usePaymentHistoryQuery(viewerId: number) {
  return useQuery<SupporterPayment[], ApiError>({
    queryKey: membershipKeys.payments(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await listPaymentHistoryAction(viewerId)),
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

'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { membershipKeys } from '@/features/memberships'
import { startPlanPaymentAction } from '@/features/checkout/server/actions'
import type { PaymentStart } from '@/features/checkout/types/checkout'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

/**
 * Starts a plan's payment. Success does not change any membership (the
 * payment is pending until the gateway callback verifies it), but a refusal
 * such as "already a member" says the lists are stale, so they are read
 * again either way.
 */
export function useStartPlanPaymentMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<PaymentStart, ApiError, number>({
    mutationKey: ['checkout', 'start', viewerId],
    mutationFn: async (tierId) =>
      unwrapApiActionResult(await startPlanPaymentAction(viewerId, tierId)),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: membershipKeys.all }),
  })
}

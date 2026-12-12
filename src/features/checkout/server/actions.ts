'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import { requestPlanPayment } from '@/features/checkout/api/checkout-api'
import {
  InvalidCheckoutResponseError,
  tierIdSchema,
} from '@/features/checkout/schemas/checkout'
import type { PaymentStart } from '@/features/checkout/types/checkout'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

/**
 * Starts the checkout of one plan for the signed-in account (FE-PAY-01):
 * origin check, the session the page rendered for, then the request. No
 * amount crosses this boundary in either direction.
 */
export async function startPlanPaymentAction(
  viewerId: number,
  tierId: number
): Promise<ApiActionResult<PaymentStart>> {
  const parsed = tierIdSchema.safeParse(tierId)
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => requestPlanPayment(token.data, parsed.data),
    (error) =>
      error instanceof InvalidCheckoutResponseError
        ? { code: 'INVALID_CHECKOUT_RESPONSE' }
        : undefined
  )
}

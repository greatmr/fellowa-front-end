import 'server-only'

import { parsePaymentStart } from '@/features/checkout/schemas/checkout'
import type { PaymentStart } from '@/features/checkout/types/checkout'
import { apiPost, withBearer } from '@/lib/api/client'

/**
 * `POST /payouts/request` (BE-PAY-01): starts the purchase of a monthly plan.
 * `tireId` is the only input; the amount is read from the tier on the server,
 * never sent. The caller is taken from the token.
 */
export async function requestPlanPayment(
  token: string,
  tierId: number
): Promise<PaymentStart> {
  return parsePaymentStart(
    await apiPost<unknown, { tireId: number }>(
      '/payouts/request',
      { tireId: tierId },
      withBearer(token)
    )
  )
}

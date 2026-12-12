/**
 * Plan checkout and payment result (FE-PAY-01). Typed from the back-end:
 * `payouts/payouts.service.ts` (`requestPayment` answers `{payment,
 * redirectUrl}`), `dto/payment-request.dto.ts` and
 * `payment-callback.controller.ts` (`PaymentResult`). Only what the screen uses.
 */

/**
 * `?result=` of the page `PAYMENT_RESULT_URL` names: the only thing the
 * redirect carries (no amount, id or token). It is a hint, never proof.
 */
export const PAYMENT_RESULTS = [
  'paid',
  'cancelled',
  'failed',
  'flagged',
  'pending',
] as const
export type PaymentResult = (typeof PAYMENT_RESULTS)[number]

/** Where the browser goes to pay: the address the API returned. */
export type PaymentStart = { redirectUrl: string }

/** The plan being joined, for the retry link on the result page. */
export type CheckoutHint = { creatorId: number; tierId: number }

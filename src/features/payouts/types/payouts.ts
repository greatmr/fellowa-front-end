/**
 * Payouts (FE-PAYOUT-01 Part A). Typed from the back-end, not from the
 * prototype: `payout-view.ts` (`PayoutView`), `payout-request.service.ts`
 * (`WithdrawalStatus`) and the user module's `PaymentInfo`
 * (`GET /user/payment`). Only the fields this screen uses.
 */

/** `PayoutStatus`. Only `requested` is ever written by the API (Q-03). */
export const PAYOUT_STATUSES = [
  'requested',
  'approved',
  'rejected',
  'paid',
  'on_hold',
] as const
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number]

/** `PayoutView`: never the full Sheba, only its last four digits (Q-33). */
export type Payout = {
  id: number
  status: PayoutStatus
  /** Integer Toman resolved by the back-end: the whole balance at request. */
  amountToman: number
  /** ISO timestamp. */
  requestedAt: string
  bankReference: string | null
  shebaLast4: string
}

/** Why `POST /payouts/withdrawals` would be refused now (DP-36 §11). */
export const PAYOUT_REFUSALS = [
  'PAYOUTS_METHOD_REQUIRED',
  'PAYOUTS_OPEN_PAYOUT',
  'PAYOUTS_BELOW_MINIMUM',
] as const
export type PayoutRefusal = (typeof PAYOUT_REFUSALS)[number]

/** `GET /payouts/withdrawals/status` (O-8, DP-36 §11). */
export type WithdrawalStatus = {
  /** Withdrawable now: paid, verified and past the hold, less open payouts. */
  balance: number
  minimumPayoutToman: number
  holdDays: number
  hasPayoutMethod: boolean
  openPayout: Payout | null
  refusal: PayoutRefusal | null
}

/**
 * What the status read answered. `unavailable` is 503
 * `INTEGRATION_NOT_CONFIGURED`: the server has no minimum or hold period yet,
 * so there is no balance to show — not an error and never a zero.
 */
export type WithdrawalStatusResult =
  { kind: 'ready'; status: WithdrawalStatus } | { kind: 'unavailable' }

/** `GET /user/payment` (`PaymentInfo`); `null` when none is saved (404). */
export type PaymentMethod = {
  /** Masked by the back-end: `********************1234`. */
  ibanNumber: string
  holderName: string
  /** Set only by a back-office process (Q-75); cleared by every save. */
  verifiedAt: string | null
}

/** `UpdatePaymentDto`: the 24 digits after `IR`, and the holder's name. */
export type UpdatePaymentPayload = {
  ibanNumber: string
  holderName: string
}

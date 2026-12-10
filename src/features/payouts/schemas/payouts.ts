import { z } from 'zod'

import {
  PAYOUT_REFUSALS,
  PAYOUT_STATUSES,
  type PaymentMethod,
  type Payout,
  type UpdatePaymentPayload,
  type WithdrawalStatus,
} from '@/features/payouts/types/payouts'
import { parseEnvelope } from '@/lib/api/envelope'
import { toLatinDigits } from '@/lib/digits'

// ---- Limits from `UpdatePaymentDto` (back-end `user/dto`) ------------------

/** `@Length(24, 24)`: the digits after `IR`; `shebaLast4` is its last four. */
export const IBAN_DIGITS = 24
/** `@MaxLength(120)`. */
export const HOLDER_NAME_MAX = 120

export class InvalidPayoutsResponseError extends Error {
  constructor() {
    super('Invalid payouts response')
    this.name = 'InvalidPayoutsResponseError'
  }
}

const invalid = () => new InvalidPayoutsResponseError()

// ---- The IBAN form ---------------------------------------------------------

/**
 * What the creator typed, as the prototype reads it (`PayoutsView.tsx:116`):
 * Persian or Arabic digits to Latin, spaces dropped, `ir` upper-cased.
 */
export function normalizeIban(value: string): string {
  return toLatinDigits(value).replace(/\s/g, '').toUpperCase()
}

/** `IR` + 24 digits, the prototype's check (`PayoutsView.tsx:121`). */
const IBAN_PATTERN = new RegExp(`^IR\\d{${IBAN_DIGITS}}$`)

export type PaymentFormValues = { iban: string; holderName: string }

export type PaymentFormMessages = {
  iban: string
  holderRequired: string
  holderLength: string
}

export function createPaymentSchema(messages: PaymentFormMessages) {
  return z.object({
    iban: z
      .string()
      .transform(normalizeIban)
      .refine((v) => IBAN_PATTERN.test(v), messages.iban),
    holderName: z
      .string()
      .trim()
      .min(1, messages.holderRequired)
      .max(HOLDER_NAME_MAX, messages.holderLength),
  })
}

/** The API takes the 24 digits; the `IR` the creator typed is not sent. */
export function toUpdatePaymentPayload(
  values: PaymentFormValues
): UpdatePaymentPayload {
  return {
    ibanNumber: normalizeIban(values.iban).slice(2),
    holderName: values.holderName.trim(),
  }
}

/** The server action re-checks what reaches the API. */
export const updatePaymentPayloadSchema = z.object({
  ibanNumber: z.string().regex(new RegExp(`^\\d{${IBAN_DIGITS}}$`)),
  holderName: z.string().trim().min(1).max(HOLDER_NAME_MAX),
})

// ---- Raw responses ---------------------------------------------------------

const integer = z.number().int().safe()

/** `PayoutView` (`payout-view.ts`). Dates arrive as ISO strings. */
const payoutSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(PAYOUT_STATUSES),
  amountToman: integer,
  requestedAt: z.string(),
  bankReference: z.string().nullable(),
  shebaLast4: z.string(),
})

const statusSchema = z.object({
  balance: integer,
  minimumPayoutToman: integer,
  holdDays: integer,
  hasPayoutMethod: z.boolean(),
  openPayout: payoutSchema.nullable(),
  refusal: z.enum(PAYOUT_REFUSALS).nullable(),
})

/** `PaymentInfo` (`GET /user/payment`): the IBAN is already masked. */
const paymentSchema = z.object({
  ibanNumber: z.string(),
  holderName: z.string(),
  verifiedAt: z.string().nullable(),
})

export function parsePayout(value: unknown): Payout {
  return parseEnvelope(payoutSchema, value, invalid)
}

export function parsePayouts(value: unknown): Payout[] {
  return parseEnvelope(z.array(payoutSchema), value, invalid)
}

export function parseWithdrawalStatus(value: unknown): WithdrawalStatus {
  return parseEnvelope(statusSchema, value, invalid)
}

export function parsePaymentMethod(value: unknown): PaymentMethod {
  const raw = parseEnvelope(paymentSchema, value, invalid)
  return {
    ibanNumber: raw.ibanNumber,
    holderName: raw.holderName,
    verifiedAt: raw.verifiedAt,
  }
}

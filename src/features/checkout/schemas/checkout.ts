import { z } from 'zod'

import {
  PAYMENT_RESULTS,
  type PaymentResult,
  type PaymentStart,
} from '@/features/checkout/types/checkout'
import { parseEnvelope } from '@/lib/api/envelope'
import { httpUrlOrNull } from '@/lib/url'

export class InvalidCheckoutResponseError extends Error {
  constructor() {
    super('Invalid checkout response')
    this.name = 'InvalidCheckoutResponseError'
  }
}

const invalid = () => new InvalidCheckoutResponseError()

/**
 * `{payment: PaymentView, redirectUrl}`: only the address is used, and only
 * an http(s) one (anything else is a contract defect).
 */
const startSchema = z
  .object({ redirectUrl: z.string() })
  .transform((raw, ctx): PaymentStart => {
    const redirectUrl = httpUrlOrNull(raw.redirectUrl)
    if (!redirectUrl) {
      ctx.addIssue({ code: 'custom', message: 'redirectUrl is not http(s)' })
      return z.NEVER
    }
    return { redirectUrl }
  })

export function parsePaymentStart(value: unknown): PaymentStart {
  return parseEnvelope(startSchema, value, invalid)
}

/** What the start action accepts: `PaymentRequestDto.tireId`. */
export const tierIdSchema = z.number().int().positive().safe()

/** `?tier=` of the checkout: a canonical positive integer. */
export const tierParamSchema = z
  .string()
  .regex(/^[1-9][0-9]{0,9}$/)
  .transform(Number)
  .pipe(tierIdSchema)

/** `?result=`; anything else is no result. */
export function parsePaymentResult(value: unknown): PaymentResult | null {
  const parsed = z.enum(PAYMENT_RESULTS).safeParse(value)
  return parsed.success ? parsed.data : null
}

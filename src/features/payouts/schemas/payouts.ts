import { z } from 'zod'

import {
  INSIGHTS_ACCESS,
  INSIGHTS_PERIODS,
  INSIGHTS_WINDOWS,
  type PostInsights,
  type PostInsightsPage,
  EARNING_KINDS,
  EARNINGS_PERIODS,
  PAYOUT_REFUSALS,
  PAYOUT_STATUSES,
  type EarningsPage,
  type EarningsSummary,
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
  hasPage: z.boolean(),
  balance: integer.nullable(),
  minimumPayoutToman: integer.nullable(),
  holdDays: integer.nullable(),
  unavailable: z.literal('INTEGRATION_NOT_CONFIGURED').nullable(),
  hasPayoutMethod: z.boolean(),
  openPayout: payoutSchema.nullable(),
  refusal: z.enum(PAYOUT_REFUSALS).nullable(),
  paidOutTotalToman: integer,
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

// ---- Earnings (BE-PAY-11) --------------------------------------------------

const totalsShape = {
  grossToman: integer,
  platformFeeToman: integer,
  gatewayFeeToman: integer,
  netToman: integer,
}

const earningsSummarySchema = z.object({
  hasPage: z.boolean(),
  timeZone: z.string().min(1),
  month: z.object({
    ...totalsShape,
    count: integer,
    startsAt: z.string(),
    endsAt: z.string(),
  }),
  allTime: z.object({
    grossToman: integer,
    netToman: integer,
    count: integer,
    averageGrossToman: integer.nullable(),
  }),
  sources: z.array(
    z.object({
      ...totalsShape,
      count: integer,
      kind: z.enum(EARNING_KINDS),
      sharePercent: z.string().nullable(),
    })
  ),
  mrrToman: integer,
  activeMemberships: integer,
  fees: z.object({
    platformPercent: z.string().nullable(),
    gatewayPercent: z.string().nullable(),
    example: z.object(totalsShape).nullable(),
  }),
  series: z.object({
    period: z.enum(EARNINGS_PERIODS),
    buckets: z.array(
      z.object({ startsAt: z.string(), grossToman: integer, count: integer })
    ),
  }),
})

const earningSchema = z.object({
  id: z.number().int().positive(),
  kind: z.enum(EARNING_KINDS),
  buyer: z.object({
    displayName: z.string(),
    alias: z.string().nullable(),
    avatar: z.string().nullable(),
  }),
  tier: z.object({ id: z.number().int(), title: z.string() }).nullable(),
  ...totalsShape,
  feesToman: integer,
  verifiedAt: z.string(),
})

const earningsPageSchema = z.object({
  items: z.array(earningSchema),
  page: z.object({
    count: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
    next: z.number().int().positive().nullable(),
  }),
})

export function parseEarningsSummary(value: unknown): EarningsSummary {
  const raw = parseEnvelope(earningsSummarySchema, value, invalid)
  return {
    hasPage: raw.hasPage,
    timeZone: raw.timeZone,
    month: raw.month,
    allTime: raw.allTime,
    sources: raw.sources,
    mrrToman: raw.mrrToman,
    activeMemberships: raw.activeMemberships,
    fees: raw.fees,
    series: raw.series,
  }
}

export function parseEarningsPage(value: unknown): EarningsPage {
  const raw = parseEnvelope(earningsPageSchema, value, invalid)
  return {
    items: raw.items,
    total: raw.page.total,
    nextPage: raw.page.next,
  }
}

/** The server action re-checks what reaches the query string. */
export const earningsPeriodSchema = z.enum(EARNINGS_PERIODS)
export const earningsPageNumberSchema = z.number().int().positive().safe()
/** `@MaxLength(100)` on the earnings list's `q`. */
export const EARNINGS_QUERY_MAX = 100
export const earningsQuerySchema = z.string().max(EARNINGS_QUERY_MAX)

const tally = z.number().int().nonnegative()

const postInsightsSchema = z.object({
  timeZone: z.string().min(1),
  totals: z.object({ views: tally, viewers: tally, publishedCount: tally }),
  series: z.object({
    period: z.enum(INSIGHTS_PERIODS),
    buckets: z.array(
      z.object({ startsAt: z.string(), views: tally, viewers: tally })
    ),
  }),
})

const postInsightsPageSchema = z.object({
  items: z.array(
    z.object({
      post: z.object({
        id: z.number().int().positive(),
        title: z.string().nullable(),
        status: z.string(),
        publishedAt: z.string().nullable(),
      }),
      access: z.enum(['free', 'members']),
      views: tally,
      viewers: tally,
      likes: tally,
    })
  ),
  page: z.object({
    total: tally,
    next: z.number().int().positive().nullable(),
  }),
})

/** `GET /content/insights`. */
export function parsePostInsights(value: unknown): PostInsights {
  return parseEnvelope(postInsightsSchema, value, invalid)
}

/** `GET /content/insights/posts`. */
export function parsePostInsightsPage(value: unknown): PostInsightsPage {
  const raw = parseEnvelope(postInsightsPageSchema, value, invalid)
  return { items: raw.items, total: raw.page.total, nextPage: raw.page.next }
}

/** The server actions' re-check of what goes into the query string. */
export const insightsRequestSchema = z.object({
  window: z.enum(INSIGHTS_WINDOWS),
  period: z.enum(INSIGHTS_PERIODS),
})

export const insightsListRequestSchema = z.object({
  window: z.enum(INSIGHTS_WINDOWS),
  access: z.enum(INSIGHTS_ACCESS),
  page: z.number().int().positive(),
})

import { z } from 'zod'

import {
  PAYMENT_KINDS,
  PAYMENT_STATUSES,
  SUPPORTER_MEMBERSHIP_STATUSES,
  type CancelledMembership,
  type MembershipsSummary,
  type Page,
  type PaymentSummary,
  type SupporterMembership,
  type SupporterPayment,
} from '@/features/memberships/types/memberships'
import { parseEnvelope } from '@/lib/api/envelope'

/** `MAX_PAGE_SIZE` of `PaginationQueryDto`. */
export const MAX_PAGE_SIZE = 100

export class InvalidMembershipsResponseError extends Error {
  constructor() {
    super('Invalid memberships response')
    this.name = 'InvalidMembershipsResponseError'
  }
}

const invalid = () => new InvalidMembershipsResponseError()

const integer = z.number().int().safe()
const id = z.number().int().positive().safe()

/** `PublicPageCard`: public fields only. */
const pageCardSchema = z.object({
  alias: z.string().nullable(),
  pageName: z.string().nullable(),
  avatar: z.string().nullable(),
})

const membershipSchema = z.object({
  id,
  page: pageCardSchema,
  tier: z.object({ id, title: z.string() }),
  priceToman: integer,
  status: z.enum(SUPPORTER_MEMBERSHIP_STATUSES),
  startedAt: z.string(),
  endsAt: z.string().nullable(),
})

const pageInfoSchema = z.object({
  count: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  next: z.number().int().positive().nullable(),
})

const summarySchema = z.object({
  activeCount: integer,
  activeTotalToman: integer,
  averageToman: integer.nullable(),
  nextRenewal: z
    .object({
      endsAt: z.string(),
      page: pageCardSchema,
      tier: z.object({ id, title: z.string() }),
    })
    .nullable(),
})

const cancelledSchema = z.object({
  id,
  status: z.enum(SUPPORTER_MEMBERSHIP_STATUSES),
  cancelledAt: z.string().nullable(),
  endsAt: z.string().nullable(),
})

/**
 * `PaymentView.price` is `String(grossToman)`: digits only. Read as a number,
 * never rounded or scaled; anything else is a contract defect.
 */
const tomanString = z.string().regex(/^\d+$/).transform(Number).pipe(integer)

const paymentSchema = z
  .object({
    id,
    tireId: id.nullable(),
    status: z.enum(PAYMENT_STATUSES),
    kind: z.enum(PAYMENT_KINDS),
    page: pageCardSchema.nullable(),
    trackingCode: z.string().nullable(),
    price: tomanString,
    paidAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .transform((raw): SupporterPayment => ({
    id: raw.id,
    tierId: raw.tireId,
    status: raw.status,
    kind: raw.kind,
    page: raw.page,
    amountToman: raw.price,
    trackingCode: raw.trackingCode,
    paidAt: raw.paidAt,
    createdAt: raw.createdAt,
  }))

export function parseMembershipsPage(
  value: unknown
): Page<SupporterMembership> {
  const raw = parseEnvelope(
    z.object({ items: z.array(membershipSchema), page: pageInfoSchema }),
    value,
    invalid
  )
  return { items: raw.items, total: raw.page.total, nextPage: raw.page.next }
}

export function parseMembershipsSummary(value: unknown): MembershipsSummary {
  return parseEnvelope(summarySchema, value, invalid)
}

export function parseCancelledMembership(value: unknown): CancelledMembership {
  return parseEnvelope(cancelledSchema, value, invalid)
}

export function parsePaymentHistory(value: unknown): SupporterPayment[] {
  return parseEnvelope(z.array(paymentSchema), value, invalid)
}

const paymentSummarySchema = z.object({
  paidCount: integer,
  paidTotalToman: integer,
})

export function parsePaymentSummary(value: unknown): PaymentSummary {
  return parseEnvelope(paymentSummarySchema, value, invalid)
}

// ---- What the server actions accept ---------------------------------------

export const membershipIdSchema = id
/** `@MaxLength(100)` on `q` of the memberships list. */
export const SEARCH_MAX = 100
export const membershipSearchSchema = z.string().trim().max(SEARCH_MAX)
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES)

import { z } from 'zod'

import {
  AUDIENCE_SORTS,
  AUDIENCE_SOURCES,
  AUDIENCE_STATUSES,
  METRICS_PERIODS,
  METRICS_WINDOWS,
  TIER_CHANGE_KINDS,
  type AudienceMember,
  type AudienceMetrics,
  type AudienceTiers,
  type TierChanges,
  type AudienceSummary,
  type BlockedMember,
  type Page,
} from '@/features/audience/types/audience'
import { parseEnvelope } from '@/lib/api/envelope'

/** `@MaxLength(100)` on `q` of both lists. */
export const SEARCH_MAX = 100
/** `user_block.reason` is `varchar(200)` (`BlockDto`). */
export const BLOCK_REASON_MAX = 200
/** `MAX_PAGE_SIZE` of `PaginationQueryDto`. */
export const MAX_PAGE_SIZE = 100

export class InvalidAudienceResponseError extends Error {
  constructor() {
    super('Invalid audience response')
    this.name = 'InvalidAudienceResponseError'
  }
}

const invalid = () => new InvalidAudienceResponseError()

const integer = z.number().int().safe()
const id = z.number().int().positive()

const memberSchema = z.object({
  id,
  alias: z.string().nullable(),
  avatar: z.string().nullable(),
  displayName: z.string().nullable(),
})

const pageInfoSchema = z.object({
  count: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  next: z.number().int().positive().nullable(),
})

const audienceItemSchema = z.object({
  member: memberSchema,
  source: z.enum(AUDIENCE_SOURCES),
  status: z.enum(AUDIENCE_STATUSES),
  following: z.boolean(),
  blocked: z.boolean(),
  tier: z.object({ id, title: z.string() }).nullable(),
  priceToman: integer.nullable(),
  ltvToman: integer,
  joinedAt: z.string(),
  endsAt: z.string().nullable(),
})

const summarySchema = z.object({
  payingCount: integer,
  paidCount: integer,
  totalLtvToman: integer,
  averageLtvToman: integer.nullable(),
  churn: z.object({
    windowDays: integer,
    ratePercent: z.string().nullable(),
    lapsed: integer,
    base: integer,
  }),
  followerCount: integer,
})

const blockedItemSchema = z.object({
  member: memberSchema,
  reason: z.string().nullable(),
  blockedAt: z.string(),
  membership: z
    .object({
      status: z.enum(['active', 'cancelled']),
      endsAt: z.string(),
    })
    .nullable(),
})

const countsSchema = z.object({
  active: integer,
  new: integer,
  cancelled: integer,
})

const metricsSchema = z.object({
  timeZone: z.string(),
  totals: countsSchema,
  series: z.object({
    period: z.enum(METRICS_PERIODS),
    buckets: z.array(countsSchema.extend({ startsAt: z.string() })),
  }),
})

const tiersSchema = z.object({
  items: z.array(
    z.object({
      tier: z.object({ id, title: z.string(), priceToman: integer }),
      activeCount: integer,
      sharePercent: z.string().nullable(),
    })
  ),
  noTierCount: integer,
  totalCount: integer,
})

const tierRefSchema = z.object({ id, title: z.string() })

const tierChangesSchema = z.object({
  items: z.array(
    z.object({
      member: memberSchema,
      kind: z.enum(TIER_CHANGE_KINDS),
      fromTier: tierRefSchema,
      toTier: tierRefSchema,
      deltaToman: integer.nullable(),
      at: z.string(),
    })
  ),
  summary: z.object({ upgrades: integer, downgrades: integer, net: integer }),
})

export function parseAudienceMetrics(value: unknown): AudienceMetrics {
  return parseEnvelope(metricsSchema, value, invalid)
}

export function parseAudienceTiers(value: unknown): AudienceTiers {
  return parseEnvelope(tiersSchema, value, invalid)
}

export function parseTierChanges(value: unknown): TierChanges {
  return parseEnvelope(tierChangesSchema, value, invalid)
}

function parsePage<T>(schema: z.ZodType<T>, value: unknown): Page<T> {
  const raw = parseEnvelope(
    z.object({ items: z.array(schema), page: pageInfoSchema }),
    value,
    invalid
  )
  return { items: raw.items, total: raw.page.total, nextPage: raw.page.next }
}

export function parseAudiencePage(value: unknown): Page<AudienceMember> {
  return parsePage(audienceItemSchema, value)
}

export function parseBlockedPage(value: unknown): Page<BlockedMember> {
  return parsePage(blockedItemSchema, value)
}

export function parseAudienceSummary(value: unknown): AudienceSummary {
  return parseEnvelope(summarySchema, value, invalid)
}

// ---- What the server actions accept ---------------------------------------

const search = z.string().trim().max(SEARCH_MAX).optional()
const pageNumber = z.number().int().positive().safe()

export const audienceRequestSchema = z.object({
  page: pageNumber,
  pageSize: z.number().int().min(1).max(MAX_PAGE_SIZE),
  filters: z.object({
    q: search,
    source: z.enum(AUDIENCE_SOURCES).optional(),
    status: z.enum(AUDIENCE_STATUSES).optional(),
    tierId: z.union([id.safe(), z.literal('none')]).optional(),
    newThisMonth: z.boolean().optional(),
    sort: z.enum(AUDIENCE_SORTS),
  }),
})

export const blockedRequestSchema = z.object({ page: pageNumber, q: search })

export const blockPayloadSchema = z.object({
  userId: id.safe(),
  blockReason: z.string().trim().max(BLOCK_REASON_MAX).optional(),
})

export const memberIdSchema = id.safe()

export const metricsRequestSchema = z.object({
  window: z.enum(METRICS_WINDOWS),
  period: z.enum(METRICS_PERIODS),
})

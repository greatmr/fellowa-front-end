import { z } from 'zod'

import type {
  PostRequiredTier,
  Tier,
  TierCover,
  TierDetail,
  TierPricingPreview,
  TierRole,
} from '@/features/tiers/types/tier'
import { parseEnvelope } from '@/lib/api/envelope'
import { httpUrlOrNull } from '@/lib/url'

// ---- Limits from the backend DTOs (`back-end/src/modules/tier/dto`) --------

/** `CreateTireDto.price` @Max: the most `tier.price_toman` numeric(12,0) holds. */
export const MAX_TIER_PRICE_TOMAN = 999_999_999_999
/** `tier.title` varchar(120). */
export const MAX_TIER_TITLE = 120
/** BE-TIER-12: the design's counter, «n / ۳۰۰». */
export const MAX_TIER_DESCRIPTION = 300
/** BE-TIER-13 [PROP]. */
export const MAX_TIER_WELCOME_NOTE = 1000
/** `tier_benefit.custom_title` varchar(160). */
export const MAX_BENEFIT_TITLE = 160
/** `benefit_template.id` smallint. */
const MAX_ROLE_ID = 32_767
/** `tier.capacity_limit` integer. */
export const MAX_TIER_CAPACITY = 2_147_483_647

/**
 * The lowest monthly price: `MIN_TIER_PRICE` in the backend's
 * `create-tire.dto.ts` (BE-TIER-06, FQ-12). The server enforces it with 400
 * `TIER_PRICE_BELOW_MINIMUM`; the builder hints it and checks it first as UX.
 */
export const MIN_TIER_PRICE_TOMAN = 100_000

/** Price shortcut chips and the guide's price step (FQ-12): input shortcuts only. */
export const TIER_PRICE_SHORTCUTS = [
  100_000, 150_000, 200_000, 350_000, 500_000,
] as const

/** `TIER_COVER_ID` in `tier-cover.ts`: the last segment of the object key. */
const TIER_COVER_ID = /^\d+-[0-9a-f]{12}\.[a-z0-9]+$/

/** `IMAGE_UPLOAD.types`: raster images only. */
export const TIER_COVER_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const

export class InvalidTierResponseError extends Error {
  constructor() {
    super('Invalid tier response')
    this.name = 'InvalidTierResponseError'
  }
}

const id = z.number().int().positive().safe()

// ---- Raw responses (what the backend sends) --------------------------------

/**
 * `roleId` is `null` for a custom benefit (BE-TIER-06); `title` is nullable in
 * the column. One such row must not throw away the whole list.
 */
const rawBenefitSchema = z.object({
  id,
  title: z.string().nullable(),
  roleId: id.nullable(),
})
const rawTierSchema = z.object({
  id,
  title: z.string(),
  description: z.string().nullish(),
  price: z.union([z.number(), z.string()]),
  highlighted: z.boolean().optional(),
  yearlyDiscountPercent: z.number().int().nullish(),
  yearlyMonthlyPrice: z.number().int().nullish(),
  yearlyPrice: z.number().int().nullish(),
  // `GET /tire`: `{id, tireId, image, url}`; `image` is the storage key and
  // `url` (BE-TIER-07) is a string whenever `cover` is an object.
  cover: z.object({ id: z.string().min(1), url: z.string().min(1) }).nullable(),
  benefits: z.array(rawBenefitSchema),
  // Owner-only, on `GET /tire` (BE-TIER-06).
  seatsTaken: z.number().int().nonnegative().safe().default(0),
  // Owner-only, on `GET /tire` (BE-TIER-08); absent from an older server.
  postCount: z.number().int().nonnegative().safe().optional(),
  // Only with `?include=archived` (BE-TIER-09).
  status: z.enum(['active', 'archived']).optional(),
})
const roleSchema = z.object({
  id,
  title: z.string(),
  persianTitle: z.string().nullish(),
})
const coverSchema = z.object({ id: z.string().min(1), url: z.string().min(1) })

/**
 * Without object storage the server's `buildUrl` returns the bare key
 * (`patreon/file/…`). Such a cover keeps its id, so saving the tier does not
 * drop it, but has no URL to draw (FE-TIER-04).
 */
function toCover(raw: { id: string; url: string }): TierCover {
  return { id: raw.id, url: httpUrlOrNull(raw.url) }
}

const invalid = () => new InvalidTierResponseError()

/** Prices may arrive as numeric strings; never round or scale chargeable money. */
export function parseTierPrice(value: number | string): number {
  const text = typeof value === 'number' ? String(value) : value.trim()
  if (!/^\d+(?:\.0+)?$/.test(text)) throw invalid()
  const price = Number(text.split('.')[0])
  if (!Number.isSafeInteger(price) || price <= 0) throw invalid()
  return price
}

const rawRequiredTierSchema = z.object({
  id,
  title: z.string().min(1),
  price: z.union([z.number(), z.string()]),
})

/**
 * `requiredTiers` on a public post (BE-CONT-17): the live plans a
 * `selected_tiers` post is for, cheapest first, as the server ordered them.
 * Absent (an older server) or not an array reads as `[]`; an entry that does
 * not parse is dropped, so one bad plan never fails the whole list. The plan's
 * name and price are public (`creators/:id/tiers`); they never decide access.
 */
export const requiredTiersSchema = z
  .unknown()
  .transform((value): PostRequiredTier[] =>
    Array.isArray(value) ? value.flatMap(toRequiredTier) : []
  )

function toRequiredTier(value: unknown): PostRequiredTier[] {
  const raw = rawRequiredTierSchema.safeParse(value)
  if (!raw.success) return []
  try {
    const priceToman = parseTierPrice(raw.data.price)
    return [{ id: raw.data.id, title: raw.data.title, priceToman }]
  } catch {
    return []
  }
}

type RawTier = z.infer<typeof rawTierSchema>

function toTier(row: RawTier): Tier {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    priceToman: parseTierPrice(row.price),
    highlighted: row.highlighted ?? false,
    yearlyDiscountPercent: row.yearlyDiscountPercent || null,
    yearlyMonthlyPrice: row.yearlyMonthlyPrice ?? null,
    yearlyPrice: row.yearlyPrice ?? null,
    cover: row.cover ? toCover(row.cover) : null,
    benefits: row.benefits.map((benefit) => ({
      id: benefit.id,
      title: benefit.title ?? '',
      roleId: benefit.roleId,
    })),
    seatsTaken: row.seatsTaken,
    postCount: row.postCount,
    archived: row.status === 'archived',
  }
}

/** `GET /tire`: the summary the tiers page lists (BE-TIER-12). */
export function parseTierList(value: unknown): Tier[] {
  return parseEnvelope(z.array(rawTierSchema), value, invalid).map(toTier)
}

const rawTierDetailSchema = rawTierSchema.extend({
  chatEnabled: z.boolean(),
  // `GET /tire/:id`: `null` for no limit, one object otherwise.
  advanced: z.object({ limitNumberUser: id }).nullable(),
  welcomeNote: z.string().nullish(),
})

/** `GET /tire/:id`: everything the edit page needs (BE-TIER-12). */
export function parseTierDetail(value: unknown): TierDetail {
  const row = parseEnvelope(rawTierDetailSchema, value, invalid)
  return {
    ...toTier(row),
    chatEnabled: row.chatEnabled,
    capacity: row.advanced?.limitNumberUser ?? null,
    welcomeNote: row.welcomeNote ?? '',
  }
}

const rawPricingPreviewSchema = z.object({
  price: z.number().int().nonnegative().safe(),
  yearlyDiscountPercent: z.number().int().nullable(),
  yearlyMonthlyPrice: z.number().int().nullable(),
  yearlyPrice: z.number().int().nullable(),
})

/** `GET /tire/pricing-preview`. */
export function parseTierPricingPreview(value: unknown): TierPricingPreview {
  return parseEnvelope(rawPricingPreviewSchema, value, invalid)
}

export function parseTierRoles(value: unknown): TierRole[] {
  return parseEnvelope(z.array(roleSchema), value, invalid)
}

/** `POST /tire/cover`. */
export function parseTierCoverUpload(value: unknown): TierCover {
  return toCover(parseEnvelope(coverSchema, value, invalid))
}

export function parseTierWrite(value: unknown): number {
  return parseEnvelope(z.object({ id }), value, invalid).id
}

export function parseTierDelete(value: unknown): void {
  parseEnvelope(z.object({ message: z.string() }), value, invalid)
}

// ---- Request input (validated again on the server before it is forwarded) --

export const tierIdSchema = id

/** A preset (`roleId`) or a custom benefit (no `roleId`, BE-TIER-06). */
const benefitInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX_BENEFIT_TITLE),
  roleId: id.max(MAX_ROLE_ID).optional(),
})

const advancedInputSchema = z.object({
  limitedUser: z.boolean(),
  limitNumberUser: id.max(MAX_TIER_CAPACITY).optional(),
})

const coverIdSchema = z.string().regex(TIER_COVER_ID)

export const tierInputSchema = z.object({
  title: z.string().trim().min(1).max(MAX_TIER_TITLE),
  description: z.string().trim().max(MAX_TIER_DESCRIPTION).optional(),
  price: z.number().int().positive().safe().max(MAX_TIER_PRICE_TOMAN),
  chatEnabled: z.boolean().optional(),
  highlighted: z.boolean().optional(),
  welcomeNote: z.string().max(MAX_TIER_WELCOME_NOTE).nullable().optional(),
  yearlyDiscountPercent: z.number().int().min(1).max(50).nullable().optional(),
  tireAdvanced: advancedInputSchema.optional(),
  benefits: z.array(benefitInputSchema).optional(),
  coverTireId: coverIdSchema.optional(),
})

export const tierUpdateInputSchema = tierInputSchema.extend({
  id,
  price: tierInputSchema.shape.price.optional(),
  coverTireId: coverIdSchema.nullable().optional(),
})

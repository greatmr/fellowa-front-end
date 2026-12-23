/**
 * Tier shapes. The backend still calls a tier `Tire`; that name stays inside
 * `api/tier-api.ts` (routes) and `schemas/tier.ts` (raw responses).
 */

/** `roleId` is `tier_benefit.template_id`; `null` is a custom benefit (BE-TIER-06). */
export type TierBenefit = { id: number; title: string; roleId: number | null }

export type Tier = {
  id: number
  title: string
  description: string
  priceToman: number
  /** BE-TIER-10: the owner's «recommended» mark; `false` from a server older than that. */
  highlighted: boolean
  /** BE-TIER-11, FQ-61: whole percent 1–50, `null` = no yearly plan. */
  yearlyDiscountPercent: number | null
  /** Server-computed integer Toman the card shows per month on the yearly plan (BE-TIER-12). */
  yearlyMonthlyPrice: number | null
  /** Server-computed integer Toman for twelve months; shown, never derived here. */
  yearlyPrice: number | null
  /** `GET /tire` `cover` `{id, url}` (`url` since BE-TIER-07); `null` for none. */
  cover: TierCover | null
  /** Benefits in their saved order (`sort_order`, BE-TIER-06). */
  benefits: TierBenefit[]
  /**
   * Owner-only seat count (BE-TIER-06, O-19, Q-72): pending plus active
   * memberships in their period, so it is "seats taken", not members.
   */
  seatsTaken: number
  /**
   * Owner-only count of the posts linked to this tier through
   * `post_tier_access`, soft-deleted ones excluded (BE-TIER-08; integer, `0`
   * when none). Optional because a server older than BE-TIER-08 does not send
   * it: the UI then says nothing about posts, never "0".
   */
  postCount?: number
  /**
   * Archived (Q-22): nobody new can join. Only `GET /tire?include=archived`
   * says so (`status`, BE-TIER-09); the default list holds active tiers only,
   * so left out means active.
   */
  archived?: boolean
}

/**
 * One tier as `GET /tire/:id` gives it (BE-TIER-12): the summary plus what only
 * an edit page needs. The list never carries these.
 */
export type TierDetail = Tier & {
  /** Q-69: whether this tier's members may chat with the page owner. */
  chatEnabled: boolean
  /** `tier.capacity_limit`; `null` is unlimited (O-19). */
  capacity: number | null
  /** BE-TIER-13: the message a new member sees; empty for none. */
  welcomeNote: string
}

/** `GET /tire/pricing-preview` (BE-TIER-12): the server's figures for a price and a discount. */
export type TierPricingPreview = {
  price: number
  yearlyDiscountPercent: number | null
  yearlyMonthlyPrice: number | null
  yearlyPrice: number | null
}

/**
 * A cover as `POST /tire/cover` and the `GET /tire` list give it. `url` is
 * `null` when the server sent something other than an absolute http(s) URL.
 */
export type TierCover = { id: string; url: string | null }

/**
 * A plan a gated post is for (BE-CONT-17 `requiredTiers`): public data, shown
 * on the gate. `priceToman` is the integer Toman `creators/:id/tiers` lists for
 * the same plan; display only.
 */
export type PostRequiredTier = { id: number; title: string; priceToman: number }

export type TierRole = {
  id: number
  title: string
  persianTitle?: string | null
}

/** Without `roleId` the benefit is custom and its `title` must be non-blank. */
export type TierBenefitPayload = { title: string; roleId?: number }

/** `tireAdvanced`: `limitedUser: false` (or no number) stores no limit. */
export type TierAdvancedPayload = {
  limitedUser: boolean
  limitNumberUser?: number
}

export type CreateTierPayload = {
  title: string
  description?: string
  price: number
  chatEnabled?: boolean
  welcomeNote?: string | null
  highlighted?: boolean
  /** `null` clears the yearly plan; left out keeps it. */
  yearlyDiscountPercent?: number | null
  tireAdvanced?: TierAdvancedPayload
  benefits?: TierBenefitPayload[]
  /** The id `POST /tire/cover` returned; left out for no cover. */
  coverTireId?: string
}

export type UpdateTierPayload = Omit<
  CreateTierPayload,
  'coverTireId' | 'price'
> & {
  id: number
  /** Left out: unchanged, and not re-checked against the minimum. */
  price?: number
  /** Left out: unchanged. `null`: remove the cover. */
  coverTireId?: string | null
}

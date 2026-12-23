import type { PostRequiredTier } from '@/features/tiers'
import type { PostBody } from '@/lib/post-body'

/**
 * Public creator page (FE-PAGE-01/03), from `GET /landing/creators/:id{,/tiers,
 * /posts}` (BE-LAND-03, Q-51; back-end/docs/modules/landing/api.md). Only what
 * the page shows. No member count or seats left exist yet.
 */
export type CreatorProfile = {
  id: number
  alias: string | null
  /**
   * BE-USER-07 (FQ-17): the page's public name; `null` until the owner gives
   * one, and then the page shows `@alias`. Never the private `displayName`.
   */
  pageName: string | null
  avatarUrl: string | null
  coverUrl: string | null
  bio: string | null
  /**
   * BE-USER-10: the About section's full text, beside the short `bio`;
   * `null` until the owner writes one (the About tab then shows the bio).
   */
  aboutText: string | null
  categoryId: number | null
  followerCount: number
  /**
   * BE-USER-10, the owner's "show public stats" switch; `true` when an older
   * backend leaves it out. Only a display choice (FQ-42 a): the follower
   * count is in the payload either way.
   */
  showPublicStats: boolean
  links: CreatorLink[]
  /**
   * BE-LAND-09: whether the token's account follows this creator; `null`
   * when the backend saw no valid token — then the visitor is anonymous.
   */
  viewerFollows: boolean | null
}

export type CreatorLink = {
  kind:
    | 'video'
    | 'instagram'
    | 'twitter'
    | 'youtube'
    | 'facebook'
    | 'telegram'
    | 'website'
  url: string
}

export type CreatorTier = {
  id: number
  title: string
  description: string | null
  /** Integer Toman as stored by the backend; display only. */
  priceToman: number
  coverUrl: string | null
  /** BE-TIER-10: the owner's «recommended» mark; `false` from an older server. */
  highlighted: boolean
  benefits: { id: number; title: string }[]
}

/**
 * One post of the creator's public list (`GET /landing/creators/:id/posts`,
 * Q-51), as an anonymous visitor may see it, whoever is looking (FQ-33 A).
 * The backend decides the level and sends only that level's keys; each
 * variant holds only those, so nothing gated travels past the parse.
 */
export type CreatorPost =
  FullCreatorPost | PartialCreatorPost | TeaserCreatorPost

type CreatorPostBase = {
  id: number
  title: string
  createdAt: string
  /**
   * BE-CONT-17: the live plans a `selected_tiers` post is for, cheapest
   * first; `[]` at every other level and when none is on sale. Public data
   * for the gate's wording; it never decides what is shown.
   */
  requiredTiers: PostRequiredTier[]
}

export type FullCreatorPost = CreatorPostBase & {
  access: 'FULL'
  /** `text` in its `bodyFormat` (Q-83); `null` without a body. */
  body: PostBody | null
}

export type PartialCreatorPost = CreatorPostBase & {
  access: 'PARTIAL'
  /**
   * The opening up to the paywall, cut on the server (whole blocks for
   * `html`); `null` at position 0.
   */
  body: PostBody | null
}

export type TeaserCreatorPost = CreatorPostBase & {
  access: 'TEASER'
  /** What the owner typed as a preview, never made from the body. */
  textPreview: string | null
}

/** One page of the list; `total` counts every published post. */
export type CreatorPostPage = {
  items: CreatorPost[]
  total: number
  nextPage: number | null
}

/**
 * A collection on the public page (`GET /landing/creators/:id/collections`,
 * BE-CONT-15, FQ-35). `postCount` counts only what the public list shows
 * (published, not future-dated), so it equals that collection's `total`.
 */
export type CreatorCollection = {
  id: number
  title: string
  description: string | null
  postCount: number
}

/** Where a goal is in its life (BE-USER-14, FQ-57); visitors see `active` only. */
export const GOAL_STATUSES = [
  'active',
  'completed',
  'ended',
  'canceled',
  'paused',
] as const

export type CreatorGoalStatus = (typeof GOAL_STATUSES)[number]

/**
 * A goal of a page (BE-USER-09/14, FQ-38, FQ-57): one active goal per page,
 * with its history. Amounts are entered by the creator in integer Toman;
 * display only (no payment computes them, and `raisedAmount` may exceed
 * `targetAmount`).
 */
export type CreatorGoal = {
  id: number
  title: string
  description: string | null
  targetAmount: number
  raisedAmount: number
  status: CreatorGoalStatus
  createdAt: string
  /** Set for a `completed`, `ended` or `canceled` goal. */
  endedAt: string | null
  /** `targetAmount - raisedAmount`, never below 0: the back-end's figure. */
  remainingToman: number
  /** `false` hides it from visitors; only its owner reads it then. */
  isVisible: boolean
  /**
   * The goal's banner (BE-USER-11): an absolute http(s) URL, or `null` when
   * it has none (or the API predates the field).
   */
  imageUrl: string | null
  updatedAt: string
}

/** A page of `GET /user/goals`, newest first. */
export type GoalsPage = {
  items: CreatorGoal[]
  total: number
  nextPage: number | null
}

/** `GET /user/goals/summary`: every goal of the page, canceled included. */
export type GoalsSummary = {
  total: number
  byStatus: Record<CreatorGoalStatus, number>
  raisedTotalToman: number
  targetTotalToman: number
}

/** `PUT /user/goal` (`UpdateGoalDto`): the whole goal. */
export type GoalPayload = {
  title: string
  description: string | null
  targetAmount: number
  raisedAmount: number
  isVisible: boolean
}

/**
 * `PUT /user/about` (`UpdateAboutDto`, BE-USER-07/10) as the edit-profile
 * dialog sends it: only the fields that changed. `null` clears a text or
 * removes a link; `showPublicStats` is never `null` (400).
 */
export type AboutPayload = {
  pageName?: string | null
  bio?: string | null
  aboutText?: string | null
  instagramLink?: string | null
  youtubeLink?: string | null
  twitterLink?: string | null
  telegramLink?: string | null
  websiteLink?: string | null
  showPublicStats?: boolean
}

/** The links the dialog edits, as `UpdateAboutDto` names them. */
export type AboutLinkField =
  | 'instagramLink'
  | 'youtubeLink'
  | 'twitterLink'
  | 'telegramLink'
  | 'websiteLink'

/** A gallery's kind (`GET /user/images?kind=`, BE-USER-12). */
export type CreatorImageKind = 'avatar' | 'cover'

/**
 * One image of the owner's avatar or cover gallery (BE-USER-12,
 * `CreatorImageView`): every upload is kept, one per kind is current.
 */
export type CreatorImage = {
  id: number
  kind: CreatorImageKind
  /** Absolute http(s) URL; anything else is dropped by the parser. */
  url: string
  isCurrent: boolean
  /** ISO 8601. */
  createdAt: string
}

/** A public category (`GET /landing/categories`, BE-LAND-07). */
export type PageCategory = { id: number; title: string }

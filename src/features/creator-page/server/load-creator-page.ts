import 'server-only'

import { readOptionalSessionToken } from '@/features/auth/server'
import {
  getCreatorCollections,
  getCreatorGoal,
  getCreatorPostPage,
  getCreatorProfile,
  getCreatorTiers,
} from '@/features/creator-page/api/creator-page-api'
import { creatorIdSchema } from '@/features/creator-page/schemas/creator-page'
import type {
  CreatorCollection,
  CreatorGoal,
  CreatorPostPage,
  CreatorProfile,
  CreatorTier,
  PageCategory,
} from '@/features/creator-page/types/creator-page'
import { loadExploreCategories } from '@/features/explore/server'
import { ApiError } from '@/lib/api/errors'
import { env } from '@/lib/env'
import { usernameLink } from '@/lib/username-link'

/**
 * Who is looking, for the action row only. `owner` is a display choice: the
 * backend still refuses self-follow and self-purchase (BE-SUBS-05).
 */
export type CreatorPageViewer = 'anonymous' | 'signedIn' | 'owner'

export type CreatorPageData = {
  profile: CreatorProfile
  /** `null` when the tier list could not be read: only that tab degrades. */
  tiers: CreatorTier[] | null
  /**
   * The first page of the public list (Q-51); the rest loads on demand.
   * `null` when it could not be read: only that tab degrades.
   */
  posts: CreatorPostPage | null
  /**
   * The public collections (BE-CONT-15, FQ-35). `null` when they could not
   * be read: the tab is left out, as it is with none.
   */
  collections: CreatorCollection[] | null
  categoryTitle: string | null
  /**
   * The goal visitors see (BE-USER-09, FQ-38): `null` when there is none,
   * it is hidden, or it could not be read (an extra; only the card is left
   * out).
   */
  goal: CreatorGoal | null
  /**
   * Only on `/me`: the owner's goal, visible or not (`GET /user/goal`), for
   * the editable card; `null` when it could not be read (the card reads it
   * itself then).
   */
  ownGoal?: { goal: CreatorGoal | null } | null
  viewer: CreatorPageViewer
  /**
   * The page's username link to copy (`NEXT_PUBLIC_APP_URL/<alias>`, FQ-37);
   * `null` when the origin is not configured or the page has no username.
   */
  pageUrl: string | null
  /**
   * The same link for reading under the name (`fellowa.ir/<alias>`,
   * FE-PAGE-06), host from `NEXT_PUBLIC_APP_URL`; `null` without a username.
   */
  pageAddress: string | null
  /**
   * Set only on the owner's own page at `/me` (BE-LAND-10): the lists
   * read `/landing/me/page/…`, and an unpublished page shows the publish bar
   * instead of the share controls. Absent on `/creators/:id`.
   */
  ownPage?: { isPublished: boolean }
  /**
   * Only on `/me`: the public categories, for the edit-profile dialog's
   * picker (FE-PAGE-07); `[]` when they could not be read.
   */
  categories?: PageCategory[]
}

/** The username link to share (FQ-37), absolute; `null` without one. */
export function pageLink(alias: string | null): string | null {
  return alias ? usernameLink(env.NEXT_PUBLIC_APP_URL, alias).url : null
}

/**
 * The username link to read (`fellowa.ir/<alias>`); `null` without a
 * username or a configured origin, so a bare `/alias` is never shown.
 */
export function pageAddress(alias: string | null): string | null {
  if (!alias) return null
  const link = usernameLink(env.NEXT_PUBLIC_APP_URL, alias)
  return link.url === null ? null : link.display
}

const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.status === 404

/**
 * Everything `/creators/:id` renders, read in parallel. The cookie's token is
 * sent with the profile read; the backend decides whether it is valid: no
 * `viewer` in its answer means anonymous, whatever the cookie claimed. `null`
 * for an id that is not canonical or a creator the backend does not publish
 * (404); any other failure propagates to the route's error boundary.
 */
export async function loadCreatorPage(
  rawId: string
): Promise<CreatorPageData | null> {
  const id = creatorIdSchema.safeParse(rawId)
  if (!id.success) return null

  const session = await readOptionalSessionToken().catch(() => null)
  try {
    const [profile, tiers, posts, collections, goal, categories] =
      await Promise.all([
        getCreatorProfile(id.data, session?.token),
        getCreatorTiers(id.data).catch((error: unknown) => {
          if (isNotFound(error)) throw error
          return null
        }),
        getCreatorPostPage(id.data, 1).catch((error: unknown) => {
          if (isNotFound(error)) throw error
          return null
        }),
        // An extra on the page: whatever fails here only hides the tab.
        getCreatorCollections(id.data).catch(() => null),
        // An extra too: whatever fails here only hides the goal card.
        getCreatorGoal(id.data).catch(() => null),
        loadExploreCategories(),
      ])
    return {
      profile,
      tiers,
      posts,
      collections,
      goal,
      categoryTitle:
        categories.find((c) => c.id === profile.categoryId)?.title ?? null,
      pageUrl: pageLink(profile.alias),
      pageAddress: pageAddress(profile.alias),
      viewer:
        profile.viewerFollows === null || !session
          ? 'anonymous'
          : session.userId === profile.id
            ? 'owner'
            : 'signedIn',
    }
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}

/** What the checkout shows of the page being joined (FE-PAY-01). */
export type CheckoutTarget = {
  creator: Pick<CreatorProfile, 'id' | 'alias' | 'pageName' | 'avatarUrl'> & {
    /** `fellowa.ir/<alias>`; `null` without a username. */
    address: string | null
  }
  tier: CreatorTier
}

/**
 * The public page and one of its on-sale tiers, for the checkout. `null` for
 * an id that is not canonical, an unpublished page or a tier the page does
 * not list (archived and stopped tiers are not on the public list, Q-22).
 * The price shown is the public tier's; the charge is read again from the
 * tier by the backend.
 */
export async function loadCheckoutTarget(
  rawCreatorId: string,
  tierId: number
): Promise<CheckoutTarget | null> {
  const id = creatorIdSchema.safeParse(rawCreatorId)
  if (!id.success) return null
  try {
    const [profile, tiers] = await Promise.all([
      getCreatorProfile(id.data),
      getCreatorTiers(id.data),
    ])
    const tier = tiers.find((candidate) => candidate.id === tierId)
    if (!tier) return null
    return {
      creator: {
        id: profile.id,
        alias: profile.alias,
        pageName: profile.pageName,
        avatarUrl: profile.avatarUrl,
        address: pageAddress(profile.alias),
      },
      tier,
    }
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}

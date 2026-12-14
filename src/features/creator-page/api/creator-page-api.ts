import 'server-only'

import {
  parseCreatorByAlias,
  parseCreatorCollections,
  parseCreatorPostPage,
  parseCreatorProfile,
  parseCreatorTiers,
  parseOwnCreatorPage,
} from '@/features/creator-page/schemas/creator-page'
import {
  parseCreatorImage,
  parseCreatorImages,
} from '@/features/creator-page/schemas/creator-image'
import {
  parseGoal,
  parseGoalOrNull,
  parseGoalsPage,
  parseGoalsSummary,
} from '@/features/creator-page/schemas/goal'
import type {
  AboutPayload,
  CreatorImageKind,
  CreatorGoalStatus,
  GoalPayload,
} from '@/features/creator-page/types/creator-page'
import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  withBearer,
} from '@/lib/api/client'
import { ApiError } from '@/lib/api/errors'

/**
 * Public creator page reads (BE-LAND-03). An unknown or unpublished creator
 * is a 404 on every route. The profile takes an optional token: with a valid
 * one the backend adds whether the viewer follows (BE-LAND-09).
 */
/**
 * `GET /landing/creators/by-alias/:alias` (BE-LAND-11, FQ-37): the published
 * page with this username, any letter case. Public, no token. 404
 * `LANDING_CREATOR_NOT_FOUND` for an unknown, unpublished, deleted or
 * malformed username.
 */
export async function getCreatorByAlias(alias: string) {
  return parseCreatorByAlias(
    await apiGet<unknown>(
      `/landing/creators/by-alias/${encodeURIComponent(alias)}`
    )
  )
}

export async function getCreatorProfile(id: number, token?: string) {
  return parseCreatorProfile(
    await apiGet<unknown>(
      `/landing/creators/${id}`,
      token ? withBearer(token) : undefined
    )
  )
}

export async function getCreatorTiers(id: number) {
  return parseCreatorTiers(
    await apiGet<unknown>(`/landing/creators/${id}/tiers`)
  )
}

/** Posts per page of the public list: the API's own default. */
export const CREATOR_POSTS_PAGE_SIZE = 20

/**
 * One page of the creator's posts, gated ones included as TEASER or PARTIAL
 * (Q-51). No token: the backend answers the visitor's view to everyone, and
 * the list stays locked for members too (FQ-33 A); they read in full on the
 * post page.
 */
export async function getCreatorPostPage(id: number, page: number) {
  return parseCreatorPostPage(
    await apiGet<unknown>(`/landing/creators/${id}/posts`, {
      params: { page, pageSize: CREATOR_POSTS_PAGE_SIZE },
    }),
    id
  )
}

/**
 * The creator's collections (BE-CONT-15, FQ-35). Public, no token: a
 * membership never widens them (FQ-33 A).
 */
export async function getCreatorCollections(id: number) {
  return parseCreatorCollections(
    await apiGet<unknown>(`/landing/creators/${id}/collections`)
  )
}

/**
 * One page of a collection's posts, the same projection as the creator's
 * post list (TEASER and PARTIAL decided on the server); no token.
 */
export async function getCreatorCollectionPostPage(
  id: number,
  collectionId: number,
  page: number
) {
  return parseCreatorPostPage(
    await apiGet<unknown>(
      `/landing/creators/${id}/collections/${collectionId}/posts`,
      { params: { page, pageSize: CREATOR_POSTS_PAGE_SIZE } }
    ),
    id
  )
}

// ---- The owner's preview (BE-LAND-10) ---------------------------------------
// `/landing/me/page…` mirrors the public routes one for one, for the token's
// own page, published or not: the same shapes, so the same parsers. Posts are
// the anonymous visitor's projection (TEASER/PARTIAL, drafts left out). 400
// `USER_ALIAS_REQUIRED` while the account has no page.

const OWN_PAGE = '/landing/me/page'

/** The caller's page as visitors see it, plus `isPublished`. */
export async function getOwnCreatorPage(token: string) {
  return parseOwnCreatorPage(await apiGet<unknown>(OWN_PAGE, withBearer(token)))
}

export async function getOwnCreatorTiers(token: string) {
  return parseCreatorTiers(
    await apiGet<unknown>(`${OWN_PAGE}/tiers`, withBearer(token))
  )
}

/** `creatorId` is the caller's own id, checked against every post. */
export async function getOwnCreatorPostPage(
  token: string,
  creatorId: number,
  page: number
) {
  return parseCreatorPostPage(
    await apiGet<unknown>(`${OWN_PAGE}/posts`, {
      ...withBearer(token),
      params: { page, pageSize: CREATOR_POSTS_PAGE_SIZE },
    }),
    creatorId
  )
}

export async function getOwnCreatorCollections(token: string) {
  return parseCreatorCollections(
    await apiGet<unknown>(`${OWN_PAGE}/collections`, withBearer(token))
  )
}

/** 404 `CONTENT_COLLECTION_NOT_FOUND` for a collection not the caller's. */
export async function getOwnCreatorCollectionPostPage(
  token: string,
  creatorId: number,
  collectionId: number,
  page: number
) {
  return parseCreatorPostPage(
    await apiGet<unknown>(`${OWN_PAGE}/collections/${collectionId}/posts`, {
      ...withBearer(token),
      params: { page, pageSize: CREATOR_POSTS_PAGE_SIZE },
    }),
    creatorId
  )
}

/**
 * Follow or unfollow (`/subscription/follow`, JWT). Idempotent from the
 * caller's side: following someone already followed (409) and unfollowing
 * someone not followed (404) both end in the state that was asked for.
 */
export async function setFollowing(
  token: string,
  creatorId: number,
  follow: boolean
): Promise<void> {
  try {
    if (follow) {
      await apiPost<unknown, { followingUserId: number }>(
        '/subscription/follow',
        { followingUserId: creatorId },
        withBearer(token)
      )
    } else {
      await apiDelete<unknown>('/subscription/follow', {
        ...withBearer(token),
        params: { followingUserId: creatorId },
      })
    }
  } catch (error) {
    const settled =
      error instanceof ApiError &&
      ((follow && error.code === 'SUB_ALREADY_FOLLOWING') ||
        (!follow && error.code === 'SUB_FOLLOW_NOT_FOUND'))
    if (!settled) throw error
  }
}

/**
 * `GET /landing/creators/:id/goal` (BE-USER-09): the goal visitors see;
 * `null` when there is none or it is hidden. 404 when the page is not public.
 */
export async function getCreatorGoal(id: number) {
  return parseGoalOrNull(await apiGet<unknown>(`/landing/creators/${id}/goal`))
}

/**
 * `GET /user/goal` (BE-USER-09): the owner's goal, visible or not, or
 * `null`. 400 `USER_ALIAS_REQUIRED` without a page.
 */
export async function getOwnGoal(token: string) {
  return parseGoalOrNull(await apiGet<unknown>('/user/goal', withBearer(token)))
}

/** `PUT /user/goal`: creates or replaces the owner's goal; answers it. */
export async function putOwnGoal(token: string, payload: GoalPayload) {
  return parseGoal(
    await apiPut<unknown, GoalPayload>('/user/goal', payload, withBearer(token))
  )
}

/** `DELETE /user/goal`: idempotent (`{ message }`, also with none). */
export async function deleteOwnGoal(token: string): Promise<void> {
  await apiDelete<unknown>('/user/goal', withBearer(token))
}

// ---- The owner's goal history (BE-USER-14) ---------------------------------

/** `GET /user/goals`: newest first; `status` and `q` filter on the server. */
export async function listOwnGoals(
  token: string,
  params: { status?: CreatorGoalStatus; q?: string; page: number }
) {
  return parseGoalsPage(
    await apiGet<unknown>('/user/goals', { ...withBearer(token), params })
  )
}

/** `GET /user/goals/summary`: counts and totals over every goal. */
export async function getOwnGoalsSummary(token: string) {
  return parseGoalsSummary(
    await apiGet<unknown>('/user/goals/summary', withBearer(token))
  )
}

/** `POST /user/goals`: a new goal; an active one pauses the current active. */
export async function postOwnGoal(token: string, payload: GoalPayload) {
  return parseGoal(
    await apiPost<unknown, GoalPayload>(
      '/user/goals',
      payload,
      withBearer(token)
    )
  )
}

/** `PUT /user/goals/:id`: edits any goal of the caller's page. */
export async function putOwnGoalById(
  token: string,
  id: number,
  payload: GoalPayload
) {
  return parseGoal(
    await apiPut<unknown, GoalPayload>(
      `/user/goals/${id}`,
      payload,
      withBearer(token)
    )
  )
}

/** `POST /user/goals/:id/status`: 409 `USER_GOAL_TRANSITION_NOT_ALLOWED`. */
export async function postOwnGoalStatus(
  token: string,
  id: number,
  status: CreatorGoalStatus
) {
  return parseGoal(
    await apiPost<unknown, { status: CreatorGoalStatus }>(
      `/user/goals/${id}/status`,
      { status },
      withBearer(token)
    )
  )
}

// ---- The owner's edit-profile dialog (FE-PAGE-07) -------------------------
// Every route answers 400 `USER_ALIAS_REQUIRED` while the account has no page.

/**
 * `PUT /user/about` (BE-USER-07/10): only the keys sent change; `null`
 * clears a text or removes a link. Answers `{ message }`.
 */
export async function putOwnAbout(
  token: string,
  payload: AboutPayload
): Promise<void> {
  await apiPut<unknown, AboutPayload>('/user/about', payload, withBearer(token))
}

/** `PUT /user/category`: 400 `USER_CATEGORY_NOT_FOUND` for an unknown id. */
export async function putOwnCategory(
  token: string,
  categoryId: number
): Promise<void> {
  await apiPut<unknown, { categoryId: number }>(
    '/user/category',
    { categoryId },
    withBearer(token)
  )
}

/**
 * An image of up to 10 MB goes Next → API → object storage before the API
 * answers, so this request alone gets the tier cover's 60 s (FE-TIER-04).
 */
export const PROFILE_IMAGE_UPLOAD_TIMEOUT_MS = 60_000

/**
 * `POST /user/goals/:id/image` (BE-USER-11/14): one file in field `image`,
 * under the avatar's image policy; answers the goal with its new `imageUrl`.
 * By id, so a goal that a save just completed can still take its image.
 */
export async function uploadOwnGoalImage(
  token: string,
  id: number,
  image: File
) {
  const body = new FormData()
  body.append('image', image, image.name)
  return parseGoal(
    await apiPost<unknown, FormData>(`/user/goals/${id}/image`, body, {
      ...withBearer(token),
      timeout: PROFILE_IMAGE_UPLOAD_TIMEOUT_MS,
    })
  )
}

/** `DELETE /user/goals/:id/image`: idempotent; answers the goal, image `null`. */
export async function deleteOwnGoalImage(token: string, id: number) {
  return parseGoal(
    await apiDelete<unknown>(`/user/goals/${id}/image`, withBearer(token))
  )
}

// ---- The owner's avatar and cover galleries (BE-USER-12) ------------------
// Every route takes the page from the token; an id of another page's image
// answers 404 `USER_IMAGE_NOT_FOUND`. The current image stays in the page
// payloads (`avatarUrl`/`coverUrl`), so the page is re-read after a change.

/** `GET /user/images?kind=`: the gallery, newest first; `[]` without a page. */
export async function getOwnImages(token: string, kind: CreatorImageKind) {
  return parseCreatorImages(
    await apiGet<unknown>('/user/images', {
      ...withBearer(token),
      params: { kind },
    }),
    kind
  )
}

/**
 * `POST /user/images?kind=`: multipart, one file in field `image`; the new
 * image becomes current. 409 `USER_IMAGE_LIMIT_REACHED` when the gallery
 * holds 5, 413 `UPLOAD_TOO_LARGE`, 415 `UPLOAD_TYPE_NOT_ALLOWED`.
 */
export async function uploadOwnImage(
  token: string,
  kind: CreatorImageKind,
  image: File
) {
  const body = new FormData()
  body.append('image', image, image.name)
  return parseCreatorImage(
    await apiPost<unknown, FormData>('/user/images', body, {
      ...withBearer(token),
      params: { kind },
      timeout: PROFILE_IMAGE_UPLOAD_TIMEOUT_MS,
    })
  )
}

/** `PUT /user/images/:id/current`: answers that image, now current. */
export async function setOwnCurrentImage(token: string, id: number) {
  return parseCreatorImage(
    await apiPut<unknown, undefined>(
      `/user/images/${id}/current`,
      undefined,
      withBearer(token)
    )
  )
}

/**
 * `DELETE /user/images/:id`: removes the image and its file; deleting the
 * current one leaves the page without one of that kind. Already gone (404
 * `USER_IMAGE_NOT_FOUND`) is the state that was asked for.
 */
export async function deleteOwnImage(token: string, id: number): Promise<void> {
  try {
    await apiDelete<unknown>(`/user/images/${id}`, withBearer(token))
  } catch (error) {
    if (!(error instanceof ApiError && error.code === 'USER_IMAGE_NOT_FOUND')) {
      throw error
    }
  }
}

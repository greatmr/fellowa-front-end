import 'server-only'

import { readOwnProfileOnce } from '@/features/auth/api/auth-api'
import {
  parseDashboardPosts,
  parseHasRows,
  parseProfile,
} from '@/features/dashboard/schemas/dashboard'
import type {
  CreatorIdentity,
  DashboardPost,
  SetupFacts,
} from '@/features/dashboard/types/dashboard'
import { apiGet, apiPut, withBearer } from '@/lib/api/client'

/**
 * The creator's setup facts (all but posts) and identity from two reads. The backend has no
 * dashboard endpoint (CP-04's `GET /me/dashboard` is not built), so each step
 * comes from the route that owns its data.
 */
export async function getDashboardProfile(
  token: string,
  viewerId: number
): Promise<{ facts: Omit<SetupFacts, 'hasPost'>; identity: CreatorIdentity }> {
  const auth = withBearer(token)
  const [profile, tiers] = await Promise.all([
    readOwnProfileOnce(token, viewerId).then(parseProfile),
    apiGet<unknown>('/tire', auth).then(parseHasRows),
  ])
  return {
    facts: {
      username: profile.username,
      isPublished: profile.isPublished,
      hasBasics: profile.hasBasics,
      hasTier: tiers,
    },
    identity: profile.identity,
  }
}

/**
 * `GET /content`: the owner's posts, newest first. One read feeds both the
 * recent-posts list and the checklist's "first post" step.
 */
export async function getRecentPosts(token: string): Promise<DashboardPost[]> {
  return parseDashboardPosts(
    await apiGet<unknown>('/content', withBearer(token))
  )
}

/** `PUT /user/publish`: idempotent; 400 `USER_ALIAS_REQUIRED` without a username. */
export async function publishPage(token: string): Promise<void> {
  await apiPut<unknown, undefined>(
    '/user/publish',
    undefined,
    withBearer(token)
  )
}

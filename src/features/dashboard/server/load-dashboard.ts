import 'server-only'

import type { AuthSession } from '@/features/auth/server'
import { getOwnGoal } from '@/features/creator-page/api/creator-page-api'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'
import {
  getDashboardProfile,
  getRecentPosts,
} from '@/features/dashboard/api/dashboard-api'
import { hasPublishedPost } from '@/features/dashboard/lib/setup-steps'
import type {
  CreatorIdentity,
  RecentPostsResult,
  SetupFacts,
} from '@/features/dashboard/types/dashboard'

export type DashboardData = {
  viewerId: number
  facts: SetupFacts
  identity: CreatorIdentity
  /** The posts widget's own outcome: a failed read shows its error state. */
  recentPosts: RecentPostsResult
  /**
   * The owner's goal, visible or not (`GET /user/goal`); `null` when it could
   * not be read, so the goal card reads it itself.
   */
  ownGoal: { goal: CreatorGoal | null } | null
}

type DashboardReads = {
  profile: ReturnType<typeof getDashboardProfile>
  recentPosts: Promise<RecentPostsResult>
  /** Read whether or not there is a username; `loadDashboard` drops it then. */
  goal: Promise<{ goal: CreatorGoal | null } | null>
}

/**
 * Starts every read the dashboard needs from the cookie's token, so they run
 * while the session is still being validated instead of after it. The
 * backend checks the token on each call; nothing read here is rendered unless
 * `getSession` confirms the same token.
 */
export function startDashboardReads(
  token: string,
  userId: number
): DashboardReads {
  const reads: DashboardReads = {
    profile: getDashboardProfile(token, userId),
    recentPosts: getRecentPosts(token).then(
      (posts): RecentPostsResult => ({ ok: true, posts }),
      (): RecentPostsResult => ({ ok: false })
    ),
    goal: getOwnGoal(token).then(
      (goal) => ({ goal }),
      () => null
    ),
  }
  // A redirect may leave these unread; a rejection must not escape as unhandled.
  void reads.profile.catch(() => undefined)
  return reads
}

/**
 * What `/dashboard` renders for the signed-in account (FE-STUDIO-01/02/05).
 * The profile and tiers reads fail the page as before (route error); a
 * failed `GET /content` stays inside the posts widget and leaves the
 * checklist's "first post" step unticked; a failed goal read stays inside
 * the goal card, which reads it again. `reads` may be started earlier with
 * `startDashboardReads` (same token), to overlap with the session check.
 */
export async function loadDashboard(
  session: AuthSession,
  reads: DashboardReads = startDashboardReads(session.token, session.user.id)
): Promise<DashboardData> {
  const [profile, recentPosts, goal] = await Promise.all([
    reads.profile,
    reads.recentPosts,
    reads.goal,
  ])
  // Without a username there is no page, and the route answers 400.
  const ownGoal = session.user.alias === null ? { goal: null } : goal
  return {
    viewerId: session.user.id,
    facts: { ...profile.facts, hasPost: hasPublishedPost(recentPosts) },
    identity: profile.identity,
    recentPosts,
    ownGoal,
  }
}

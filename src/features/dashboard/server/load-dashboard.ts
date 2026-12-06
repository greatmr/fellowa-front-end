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

/**
 * What `/dashboard` renders for the signed-in account (FE-STUDIO-01/02/05).
 * The profile and tiers reads fail the page as before (route error); a
 * failed `GET /content` stays inside the posts widget and leaves the
 * checklist's "first post" step unticked; a failed goal read stays inside
 * the goal card, which reads it again.
 */
export async function loadDashboard(
  session: AuthSession
): Promise<DashboardData> {
  const [profile, recentPosts, ownGoal] = await Promise.all([
    getDashboardProfile(session.token, session.user.id),
    getRecentPosts(session.token).then(
      (posts): RecentPostsResult => ({ ok: true, posts }),
      (): RecentPostsResult => ({ ok: false })
    ),
    // Without a username there is no page, and the route answers 400.
    session.user.alias === null
      ? Promise.resolve({ goal: null })
      : getOwnGoal(session.token).then(
          (goal) => ({ goal }),
          () => null
        ),
  ])
  return {
    viewerId: session.user.id,
    facts: { ...profile.facts, hasPost: hasPublishedPost(recentPosts) },
    identity: profile.identity,
    recentPosts,
    ownGoal,
  }
}

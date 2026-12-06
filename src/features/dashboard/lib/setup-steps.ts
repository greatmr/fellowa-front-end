import type {
  RecentPostsResult,
  SetupFacts,
  SetupStep,
} from '@/features/dashboard/types/dashboard'

/**
 * The welcome card's six steps and whether each is done (presentation
 * `DashboardView` :130-195 @ af4966f), derived from real rows on every
 * visit — never a stored progress counter (CP-04). "Goal" is done while the
 * page's goal is shown to visitors (`isVisible`, the design's `isActive`);
 * "promote" once the page is public with a published post, as designed. A
 * step whose data could not be read is not ticked.
 */
export function deriveSetupSteps(
  facts: SetupFacts,
  goalVisible: boolean
): SetupStep[] {
  const hasPost = facts.hasPost === true
  return [
    { id: 'basics', done: facts.hasBasics },
    { id: 'goal', done: goalVisible },
    { id: 'firstPost', done: hasPost },
    { id: 'plans', done: facts.hasTier },
    { id: 'publish', done: facts.isPublished },
    { id: 'promote', done: facts.isPublished && hasPost },
  ]
}

/**
 * "Publish your first post": a published post, not a draft (a draft reads
 * `visibility.datePublished: null`). `null` when the posts could not be read.
 */
export function hasPublishedPost(result: RecentPostsResult): boolean | null {
  return result.ok
    ? result.posts.some((post) => post.publishedAt !== null)
    : null
}

/**
 * A page needs a username and something to sell before it goes live (CP-05).
 * This only decides whether the button is offered; the backend still answers
 * for the publish itself (400 `USER_ALIAS_REQUIRED` without a username).
 */
export function publishBlockedBy(
  facts: SetupFacts
): 'username' | 'firstTier' | null {
  if (facts.username === null) return 'username'
  if (!facts.hasTier) return 'firstTier'
  return null
}

/**
 * The `panel.dashboard` message saying why publish is held back, shared by
 * the banner and the checklist's publish row. Only the missing username has
 * one: the missing-tier hint was removed by the owner (2026-12-06,
 * FE-PAGE-08: the design shows none); the button is still held back.
 */
export function publishBlockedMessageKey(
  blockedBy: ReturnType<typeof publishBlockedBy>
): 'publishNeedsUsername' | null {
  return blockedBy === 'username' ? 'publishNeedsUsername' : null
}

import type { PostAuthor } from '@/features/creator-page/components/creator-post-card'
import type { CreatorPost } from '@/features/creator-page/types/creator-page'

export const FEED_SCOPES = ['all', 'memberships'] as const
/** `GET /feed?scope=`: the design's «خانه» and «عضویت‌های من» tabs (BE-FEED-01). */
export type FeedScope = (typeof FEED_SCOPES)[number]

/** One post of the feed: the access level the server named, and what it holds. */
export type FeedPost = {
  creatorId: number
  /** What the post holds (`text`, `image`, `video`, `audio`, `link`, `poll`). */
  type: string
  /** FULL only: the post carries an attachment. */
  hasAttachment: boolean
  post: CreatorPost
}

export type FeedPage = {
  items: FeedPost[]
  total: number
  nextPage: number | null
  /** The page owners of `items`, by account id. */
  authors: Record<number, PostAuthor>
}

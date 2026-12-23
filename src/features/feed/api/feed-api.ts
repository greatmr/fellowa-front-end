import 'server-only'

import { getCreatorProfile } from '@/features/creator-page/api/creator-page-api'
import type { PostAuthor } from '@/features/creator-page/components/creator-post-card'
import { parseFeedPage } from '@/features/feed/schemas/feed'
import type { FeedPage, FeedScope } from '@/features/feed/types/feed'
import { apiGet, withBearer } from '@/lib/api/client'
import { publicPageTitle } from '@/lib/page-name'

export const FEED_PAGE_SIZE = 20

/** `GET /feed` for the token's account, with the page owners' public names. */
export async function getFeedPage(
  token: string,
  page: number,
  scope: FeedScope
): Promise<FeedPage> {
  const feed = parseFeedPage(
    await apiGet<unknown>(
      `/feed?page=${page}&pageSize=${FEED_PAGE_SIZE}&scope=${scope}`,
      withBearer(token)
    )
  )
  const ids = [...new Set(feed.items.map((item) => item.creatorId))]
  const entries = await Promise.all(
    ids.map(async (id): Promise<[number, PostAuthor]> => {
      try {
        const profile = await getCreatorProfile(id)
        const title = publicPageTitle(profile)
        const name = title?.name ?? ''
        return [
          id,
          {
            name,
            initial: title?.initial ?? name.slice(0, 1),
            avatarUrl: profile.avatarUrl,
          },
        ]
      } catch {
        // A name that cannot be read leaves the card without one, not the feed.
        return [id, { name: '', initial: '', avatarUrl: null }]
      }
    })
  )
  return { ...feed, authors: Object.fromEntries(entries) }
}

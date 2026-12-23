'use client'

import { useInfiniteQuery } from '@tanstack/react-query'

import { loadFeedPageAction } from '@/features/feed/server/actions'
import type { FeedPage, FeedScope } from '@/features/feed/types/feed'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

export const feedKeys = {
  scope: (viewerId: number, scope: FeedScope) =>
    ['feed', viewerId, scope] as const,
}

export function useFeedQuery(viewerId: number, scope: FeedScope) {
  return useInfiniteQuery<
    FeedPage,
    ApiError,
    { pages: FeedPage[] },
    ReturnType<typeof feedKeys.scope>,
    number
  >({
    queryKey: feedKeys.scope(viewerId, scope),
    queryFn: async ({ pageParam }) =>
      unwrapApiActionResult(
        await loadFeedPageAction(viewerId, pageParam, scope)
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
  })
}

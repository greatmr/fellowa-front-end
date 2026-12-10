'use client'

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  blockMemberAction,
  getAudienceSummaryAction,
  listAudienceAction,
  listBlockedAction,
  unblockMemberAction,
} from '@/features/audience/server/actions'
import type {
  AudienceFilters,
  AudienceMember,
  AudienceSummary,
  BlockedMember,
  BlockPayload,
  Page,
} from '@/features/audience/types/audience'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

/** The table's page size: the back-end's default. */
export const AUDIENCE_PAGE_SIZE = 20

export const audienceKeys = {
  all: ['audience'] as const,
  list: (viewerId: number, pageSize: number, filters: AudienceFilters) =>
    ['audience', 'list', viewerId, pageSize, filters] as const,
  summary: (viewerId: number) => ['audience', 'summary', viewerId] as const,
  blocked: (viewerId: number, q: string) =>
    ['audience', 'blocked', viewerId, q] as const,
  mutation: (name: string, viewerId: number) =>
    ['audience', 'mutation', name, viewerId] as const,
}

export function useAudienceSummaryQuery(viewerId: number) {
  return useQuery<AudienceSummary, ApiError>({
    queryKey: audienceKeys.summary(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getAudienceSummaryAction(viewerId)),
  })
}

/**
 * The audience, page by page ("load more"). A change of filter keeps the
 * previous rows on screen until the new answer arrives.
 */
export function useAudienceListQuery(
  viewerId: number,
  filters: AudienceFilters,
  pageSize: number = AUDIENCE_PAGE_SIZE
) {
  return useInfiniteQuery<
    Page<AudienceMember>,
    ApiError,
    { pages: Page<AudienceMember>[] },
    ReturnType<typeof audienceKeys.list>,
    number
  >({
    queryKey: audienceKeys.list(viewerId, pageSize, filters),
    queryFn: async ({ pageParam }) =>
      unwrapApiActionResult(
        await listAudienceAction(viewerId, pageParam, pageSize, filters)
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
    placeholderData: keepPreviousData,
  })
}

/** The caller's blocks, newest first, page by page. */
export function useBlockedListQuery(viewerId: number, q: string) {
  return useInfiniteQuery<
    Page<BlockedMember>,
    ApiError,
    { pages: Page<BlockedMember>[] },
    ReturnType<typeof audienceKeys.blocked>,
    number
  >({
    queryKey: audienceKeys.blocked(viewerId, q),
    queryFn: async ({ pageParam }) =>
      unwrapApiActionResult(await listBlockedAction(viewerId, pageParam, q)),
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
    placeholderData: keepPreviousData,
  })
}

/**
 * A block or an unblock changes the list (`blocked`), the blocked list and
 * the follower count: everything under `audience` is read again, never
 * patched by hand.
 */
function useInvalidateAudience() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: audienceKeys.all })
}

export function useBlockMemberMutation(viewerId: number) {
  const invalidate = useInvalidateAudience()
  return useMutation<null, ApiError, BlockPayload>({
    mutationKey: audienceKeys.mutation('block', viewerId),
    mutationFn: async (payload) =>
      unwrapApiActionResult(await blockMemberAction(viewerId, payload)),
    onSettled: invalidate,
  })
}

export function useUnblockMemberMutation(viewerId: number) {
  const invalidate = useInvalidateAudience()
  return useMutation<null, ApiError, number>({
    mutationKey: audienceKeys.mutation('unblock', viewerId),
    mutationFn: async (userId) =>
      unwrapApiActionResult(await unblockMemberAction(viewerId, userId)),
    onSettled: invalidate,
  })
}

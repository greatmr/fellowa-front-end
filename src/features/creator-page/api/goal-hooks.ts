'use client'

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  createOwnGoalAction,
  deleteOwnGoalAction,
  deleteOwnGoalImageAction,
  getOwnGoalAction,
  getOwnGoalsSummaryAction,
  listOwnGoalsAction,
  saveOwnGoalAction,
  setOwnGoalStatusAction,
  updateOwnGoalAction,
  uploadOwnGoalImageAction,
} from '@/features/creator-page/server/goal-actions'
import type {
  CreatorGoal,
  CreatorGoalStatus,
  GoalPayload,
  GoalsPage,
  GoalsSummary,
} from '@/features/creator-page/types/creator-page'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

export const goalKeys = {
  own: (viewerId: number) => ['creator-page', viewerId, 'own-goal'] as const,
  history: (viewerId: number) => ['creator-page', viewerId, 'goals'] as const,
  list: (viewerId: number, status: string, q: string) =>
    ['creator-page', viewerId, 'goals', 'list', status, q] as const,
  summary: (viewerId: number) =>
    ['creator-page', viewerId, 'goals', 'summary'] as const,
}

/**
 * The owner's goal on `/me` (`GET /user/goal`), visible or not. Starts from
 * what the server read with the page when it could; otherwise it reads it.
 */
export function useOwnGoalQuery(
  viewerId: number,
  initial: { goal: CreatorGoal | null } | null,
  /** `false` for a view that only mirrors the cached goal (no refetch on mount). */
  refetchOnMount = true,
  /** `false` when there is no page yet: the route answers 400 without one. */
  enabled = true
) {
  return useQuery<CreatorGoal | null, ApiError>({
    queryKey: goalKeys.own(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getOwnGoalAction(viewerId)),
    ...(initial === null ? {} : { initialData: initial.goal }),
    refetchOnMount,
    enabled,
  })
}

/** Every goal read and write is stale after any goal write. */
function useRefreshGoals(viewerId: number) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: goalKeys.own(viewerId) })
    void queryClient.invalidateQueries({ queryKey: goalKeys.history(viewerId) })
  }
}

/** The answer of a write to the current goal becomes the cached one. */
const asCurrent = (goal: CreatorGoal) =>
  goal.status === 'active' || goal.status === 'paused' ? goal : null

/**
 * Saves a goal: by `id` when it exists, otherwise a new one, either as the
 * page's current goal (`PUT /user/goal`, the creator page and dashboard) or
 * beside it (`POST /user/goals`, the reports page).
 */
export function useSaveGoalMutation(viewerId: number) {
  const queryClient = useQueryClient()
  const refresh = useRefreshGoals(viewerId)
  return useMutation<
    CreatorGoal,
    ApiError,
    { id: number | null; asHistory: boolean; payload: GoalPayload }
  >({
    mutationKey: ['creator-page', viewerId, 'save-goal'],
    mutationFn: async ({ id, asHistory, payload }) =>
      unwrapApiActionResult(
        id !== null
          ? await updateOwnGoalAction(viewerId, id, payload)
          : asHistory
            ? await createOwnGoalAction(viewerId, payload)
            : await saveOwnGoalAction(viewerId, payload)
      ),
    onSuccess: (goal, { asHistory }) => {
      if (!asHistory) {
        queryClient.setQueryData(goalKeys.own(viewerId), asCurrent(goal))
      }
      refresh()
    },
  })
}

/** Cancels the current goal; the page then offers to create one. */
export function useDeleteGoalMutation(viewerId: number) {
  const queryClient = useQueryClient()
  const refresh = useRefreshGoals(viewerId)
  return useMutation<null, ApiError, void>({
    mutationKey: ['creator-page', viewerId, 'delete-goal'],
    mutationFn: async () =>
      unwrapApiActionResult(await deleteOwnGoalAction(viewerId)),
    onSuccess: () => {
      queryClient.setQueryData(goalKeys.own(viewerId), null)
      refresh()
    },
  })
}

/** A lifecycle step on one goal. */
export function useGoalStatusMutation(viewerId: number) {
  const refresh = useRefreshGoals(viewerId)
  return useMutation<
    CreatorGoal,
    ApiError,
    { id: number; status: CreatorGoalStatus }
  >({
    mutationKey: ['creator-page', viewerId, 'goal-status'],
    mutationFn: async ({ id, status }) =>
      unwrapApiActionResult(await setOwnGoalStatusAction(viewerId, id, status)),
    // A refused step means the goal changed elsewhere: read it again too.
    onSettled: refresh,
  })
}

/**
 * Replaces a goal's image with `file`, or removes it with `null`
 * (BE-USER-11), by the goal's id.
 */
export function useSaveGoalImageMutation(viewerId: number) {
  const refresh = useRefreshGoals(viewerId)
  return useMutation<CreatorGoal, ApiError, { id: number; file: File | null }>({
    mutationKey: ['creator-page', viewerId, 'save-goal-image'],
    mutationFn: async ({ id, file }) => {
      if (file === null) {
        return unwrapApiActionResult(
          await deleteOwnGoalImageAction(viewerId, id)
        )
      }
      const form = new FormData()
      form.append('image', file)
      return unwrapApiActionResult(
        await uploadOwnGoalImageAction(viewerId, id, form)
      )
    },
    onSuccess: refresh,
  })
}

/** The goal history, newest first, one server page at a time. */
export function useGoalsListQuery(
  viewerId: number,
  status: CreatorGoalStatus | undefined,
  q: string
) {
  return useInfiniteQuery<
    GoalsPage,
    ApiError,
    { pages: GoalsPage[] },
    ReturnType<typeof goalKeys.list>,
    number
  >({
    queryKey: goalKeys.list(viewerId, status ?? 'all', q),
    queryFn: async ({ pageParam }) =>
      unwrapApiActionResult(
        await listOwnGoalsAction(viewerId, { status, q, page: pageParam })
      ),
    placeholderData: keepPreviousData,
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
  })
}

export function useGoalsSummaryQuery(viewerId: number, enabled = true) {
  return useQuery<GoalsSummary, ApiError>({
    queryKey: goalKeys.summary(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await getOwnGoalsSummaryAction(viewerId)),
    enabled,
  })
}

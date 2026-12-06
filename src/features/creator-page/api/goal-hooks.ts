'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  deleteOwnGoalAction,
  deleteOwnGoalImageAction,
  getOwnGoalAction,
  saveOwnGoalAction,
  uploadOwnGoalImageAction,
} from '@/features/creator-page/server/goal-actions'
import type {
  CreatorGoal,
  GoalPayload,
} from '@/features/creator-page/types/creator-page'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

export const goalKeys = {
  own: (viewerId: number) => ['creator-page', viewerId, 'own-goal'] as const,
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

/** Saves the goal; the answer becomes the cached goal, then it is re-read. */
export function useSaveGoalMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<CreatorGoal, ApiError, GoalPayload>({
    mutationKey: ['creator-page', viewerId, 'save-goal'],
    mutationFn: async (payload) =>
      unwrapApiActionResult(await saveOwnGoalAction(viewerId, payload)),
    onSuccess: (goal) => {
      queryClient.setQueryData(goalKeys.own(viewerId), goal)
      void queryClient.invalidateQueries({ queryKey: goalKeys.own(viewerId) })
    },
  })
}

/** Deletes the goal; the page then offers to create one. */
export function useDeleteGoalMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<null, ApiError, void>({
    mutationKey: ['creator-page', viewerId, 'delete-goal'],
    mutationFn: async () =>
      unwrapApiActionResult(await deleteOwnGoalAction(viewerId)),
    onSuccess: () => {
      queryClient.setQueryData(goalKeys.own(viewerId), null)
      void queryClient.invalidateQueries({ queryKey: goalKeys.own(viewerId) })
    },
  })
}

/**
 * Replaces the goal's image with `file`, or removes it with `null`
 * (BE-USER-11); the answer becomes the cached goal, then it is re-read.
 */
export function useSaveGoalImageMutation(viewerId: number) {
  const queryClient = useQueryClient()
  return useMutation<CreatorGoal, ApiError, File | null>({
    mutationKey: ['creator-page', viewerId, 'save-goal-image'],
    mutationFn: async (file) => {
      if (file === null) {
        return unwrapApiActionResult(await deleteOwnGoalImageAction(viewerId))
      }
      const form = new FormData()
      form.append('image', file)
      return unwrapApiActionResult(
        await uploadOwnGoalImageAction(viewerId, form)
      )
    },
    onSuccess: (goal) => {
      queryClient.setQueryData(goalKeys.own(viewerId), goal)
      void queryClient.invalidateQueries({ queryKey: goalKeys.own(viewerId) })
    },
  })
}

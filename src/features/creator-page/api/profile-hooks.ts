'use client'

import { useMutation } from '@tanstack/react-query'

import {
  deleteOwnImageAction,
  updateOwnAboutAction,
  updateOwnCategoryAction,
  uploadOwnImageAction,
} from '@/features/creator-page/server/profile-actions'
import type {
  AboutPayload,
  ProfileImageType,
} from '@/features/creator-page/types/creator-page'
import { unwrapApiActionResult } from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

const profileMutationKey = (name: string, viewerId: number) =>
  ['creator-page', viewerId, 'profile', name] as const

/**
 * The edit-profile dialog's writes (FE-PAGE-07). The page they change is
 * rendered on the server from `/landing/me/page`, not held in the query
 * cache, so the dialog refreshes the route once it has saved.
 */
export function useUpdateAboutMutation(viewerId: number) {
  return useMutation<null, ApiError, AboutPayload>({
    mutationKey: profileMutationKey('about', viewerId),
    mutationFn: async (payload) =>
      unwrapApiActionResult(await updateOwnAboutAction(viewerId, payload)),
  })
}

export function useUpdateCategoryMutation(viewerId: number) {
  return useMutation<null, ApiError, number>({
    mutationKey: profileMutationKey('category', viewerId),
    mutationFn: async (categoryId) =>
      unwrapApiActionResult(
        await updateOwnCategoryAction(viewerId, categoryId)
      ),
  })
}

/** A new image replaces the current one; `null` removes it. */
export function useSaveImageMutation(viewerId: number) {
  return useMutation<
    null,
    ApiError,
    { type: ProfileImageType; file: File | null }
  >({
    mutationKey: profileMutationKey('image', viewerId),
    mutationFn: async ({ type, file }) => {
      if (file === null) {
        return unwrapApiActionResult(await deleteOwnImageAction(viewerId, type))
      }
      const form = new FormData()
      form.append('image', file)
      return unwrapApiActionResult(
        await uploadOwnImageAction(viewerId, type, form)
      )
    },
  })
}

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  deleteOwnImageAction,
  listOwnImagesAction,
  setOwnCurrentImageAction,
  updateOwnAboutAction,
  updateOwnCategoryAction,
  uploadOwnImageAction,
} from '@/features/creator-page/server/profile-actions'
import type {
  AboutPayload,
  CreatorImage,
  CreatorImageKind,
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

export const creatorImageKeys = {
  all: (viewerId: number) => ['creator-page', viewerId, 'images'] as const,
  gallery: (viewerId: number, kind: CreatorImageKind) =>
    [...creatorImageKeys.all(viewerId), kind] as const,
}

/**
 * The owner's avatar or cover gallery (BE-USER-12), newest first. Read when
 * the dialog opens; every write below updates it, then re-reads it.
 */
export function useOwnImagesQuery(viewerId: number, kind: CreatorImageKind) {
  return useQuery<CreatorImage[], ApiError>({
    queryKey: creatorImageKeys.gallery(viewerId, kind),
    queryFn: async () =>
      unwrapApiActionResult(await listOwnImagesAction(viewerId, kind)),
    // The owner's own, changed from this dialog only: always re-read on open.
    staleTime: 0,
  })
}

function useGalleryUpdate(viewerId: number) {
  const queryClient = useQueryClient()
  return (
    kind: CreatorImageKind,
    update: (images: CreatorImage[]) => CreatorImage[]
  ) => {
    const key = creatorImageKeys.gallery(viewerId, kind)
    queryClient.setQueryData<CreatorImage[]>(key, (images) =>
      images ? update(images) : images
    )
    void queryClient.invalidateQueries({ queryKey: key })
  }
}

/** Adds `file` to the `kind` gallery; the server makes it current. */
export function useUploadImageMutation(viewerId: number) {
  const updateGallery = useGalleryUpdate(viewerId)
  return useMutation<
    CreatorImage,
    ApiError,
    { kind: CreatorImageKind; file: File }
  >({
    mutationKey: profileMutationKey('upload-image', viewerId),
    mutationFn: async ({ kind, file }) => {
      const form = new FormData()
      form.append('image', file)
      return unwrapApiActionResult(
        await uploadOwnImageAction(viewerId, kind, form)
      )
    },
    onSuccess: (image, { kind }) =>
      updateGallery(kind, (images) => [
        image,
        ...images.map((item) => ({ ...item, isCurrent: false })),
      ]),
  })
}

/** Makes gallery image `id` the current one of its kind. */
export function useSetCurrentImageMutation(viewerId: number) {
  const updateGallery = useGalleryUpdate(viewerId)
  return useMutation<
    CreatorImage,
    ApiError,
    { kind: CreatorImageKind; id: number }
  >({
    mutationKey: profileMutationKey('current-image', viewerId),
    mutationFn: async ({ id }) =>
      unwrapApiActionResult(await setOwnCurrentImageAction(viewerId, id)),
    onSuccess: (image, { kind }) =>
      updateGallery(kind, (images) =>
        images.map((item) => ({ ...item, isCurrent: item.id === image.id }))
      ),
  })
}

/** Deletes gallery image `id`; deleting the current one leaves none. */
export function useDeleteImageMutation(viewerId: number) {
  const updateGallery = useGalleryUpdate(viewerId)
  return useMutation<null, ApiError, { kind: CreatorImageKind; id: number }>({
    mutationKey: profileMutationKey('delete-image', viewerId),
    mutationFn: async ({ id }) =>
      unwrapApiActionResult(await deleteOwnImageAction(viewerId, id)),
    onSuccess: (_data, { kind, id }) =>
      updateGallery(kind, (images) => images.filter((item) => item.id !== id)),
  })
}

'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import {
  deleteOwnImage,
  getOwnImages,
  putOwnAbout,
  putOwnCategory,
  setOwnCurrentImage,
  uploadOwnImage,
} from '@/features/creator-page/api/creator-page-api'
import { profileImageProblem } from '@/features/creator-page/lib/profile-image'
import {
  InvalidCreatorImageResponseError,
  creatorImageIdSchema,
  creatorImageKindSchema,
} from '@/features/creator-page/schemas/creator-image'
import {
  aboutPayloadSchema,
  categoryIdSchema,
} from '@/features/creator-page/schemas/edit-profile'
import type {
  AboutPayload,
  CreatorImage,
  CreatorImageKind,
} from '@/features/creator-page/types/creator-page'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

const invalid = { ok: false, status: 400, code: 'INVALID_REQUEST' } as const

/** The edit-profile dialog shows what the API said beside its own message. */
const EXPOSE = { exposeMessages: true }

/**
 * The owner's edit-profile dialog (FE-PAGE-07; galleries FE-PAGE-08). Each action is the signed-in
 * owner's: origin check, a validated session and the viewer id the page
 * rendered for (`authorizedViewerToken`); the input is re-checked before it
 * reaches the API.
 */
export async function updateOwnAboutAction(
  viewerId: number,
  input: AboutPayload
): Promise<ApiActionResult<null>> {
  const parsed = aboutPayloadSchema.safeParse(input)
  if (!parsed.success) return invalid
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    async () => {
      await putOwnAbout(token.data, parsed.data)
      return null
    },
    undefined,
    EXPOSE
  )
}

export async function updateOwnCategoryAction(
  viewerId: number,
  categoryId: number
): Promise<ApiActionResult<null>> {
  const parsed = categoryIdSchema.safeParse(categoryId)
  if (!parsed.success) return invalid
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    async () => {
      await putOwnCategory(token.data, parsed.data)
      return null
    },
    undefined,
    EXPOSE
  )
}

const asImageError = (error: unknown) =>
  error instanceof InvalidCreatorImageResponseError
    ? { code: 'INVALID_IMAGE_RESPONSE' }
    : undefined

/** The owner's avatar or cover gallery (BE-USER-12), newest first. */
export async function listOwnImagesAction(
  viewerId: number,
  kind: CreatorImageKind
): Promise<ApiActionResult<CreatorImage[]>> {
  const parsedKind = creatorImageKindSchema.safeParse(kind)
  if (!parsedKind.success) return invalid
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => getOwnImages(token.data, parsedKind.data),
    asImageError,
    EXPOSE
  )
}

/**
 * Adds an image to a gallery; it becomes current. `form` carries one part,
 * `image`, of an allowed type and size.
 */
export async function uploadOwnImageAction(
  viewerId: number,
  kind: CreatorImageKind,
  form: FormData
): Promise<ApiActionResult<CreatorImage>> {
  const parsedKind = creatorImageKindSchema.safeParse(kind)
  const image = form.get('image')
  if (
    !parsedKind.success ||
    !(image instanceof File) ||
    profileImageProblem(image) !== null
  ) {
    return invalid
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => uploadOwnImage(token.data, parsedKind.data, image),
    asImageError,
    EXPOSE
  )
}

/** Makes a gallery image the current avatar or cover. */
export async function setOwnCurrentImageAction(
  viewerId: number,
  id: number
): Promise<ApiActionResult<CreatorImage>> {
  const parsedId = creatorImageIdSchema.safeParse(id)
  if (!parsedId.success) return invalid
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => setOwnCurrentImage(token.data, parsedId.data),
    asImageError,
    EXPOSE
  )
}

/** Deletes a gallery image (already gone counts as deleted). */
export async function deleteOwnImageAction(
  viewerId: number,
  id: number
): Promise<ApiActionResult<null>> {
  const parsedId = creatorImageIdSchema.safeParse(id)
  if (!parsedId.success) return invalid
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    async () => {
      await deleteOwnImage(token.data, parsedId.data)
      return null
    },
    undefined,
    EXPOSE
  )
}

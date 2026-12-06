'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import {
  deleteOwnImage,
  putOwnAbout,
  putOwnCategory,
  uploadOwnImage,
} from '@/features/creator-page/api/creator-page-api'
import { profileImageProblem } from '@/features/creator-page/lib/profile-image'
import {
  aboutPayloadSchema,
  categoryIdSchema,
  profileImageTypeSchema,
} from '@/features/creator-page/schemas/edit-profile'
import type {
  AboutPayload,
  ProfileImageType,
} from '@/features/creator-page/types/creator-page'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

const invalid = { ok: false, status: 400, code: 'INVALID_REQUEST' } as const

/** The edit-profile dialog shows what the API said beside its own message. */
const EXPOSE = { exposeMessages: true }

/**
 * The owner's edit-profile dialog (FE-PAGE-07). Each action is the signed-in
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

/** `form` carries one part, `image`, of an allowed type and size. */
export async function uploadOwnImageAction(
  viewerId: number,
  type: ProfileImageType,
  form: FormData
): Promise<ApiActionResult<null>> {
  const parsedType = profileImageTypeSchema.safeParse(type)
  const image = form.get('image')
  if (
    !parsedType.success ||
    !(image instanceof File) ||
    profileImageProblem(image) !== null
  ) {
    return invalid
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    async () => {
      await uploadOwnImage(token.data, parsedType.data, image)
      return null
    },
    undefined,
    EXPOSE
  )
}

export async function deleteOwnImageAction(
  viewerId: number,
  type: ProfileImageType
): Promise<ApiActionResult<null>> {
  const parsedType = profileImageTypeSchema.safeParse(type)
  if (!parsedType.success) return invalid
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    async () => {
      await deleteOwnImage(token.data, parsedType.data)
      return null
    },
    undefined,
    EXPOSE
  )
}

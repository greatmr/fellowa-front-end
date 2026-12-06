'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import {
  deleteOwnGoal,
  deleteOwnGoalImage,
  getOwnGoal,
  putOwnGoal,
  uploadOwnGoalImage,
} from '@/features/creator-page/api/creator-page-api'
import { profileImageProblem } from '@/features/creator-page/lib/profile-image'
import {
  InvalidGoalResponseError,
  goalPayloadSchema,
} from '@/features/creator-page/schemas/goal'
import type {
  CreatorGoal,
  GoalPayload,
} from '@/features/creator-page/types/creator-page'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

/** The owner's goal form shows what the API said beside its own message. */
const EXPOSE = { exposeMessages: true }

const asGoalError = (error: unknown) =>
  error instanceof InvalidGoalResponseError
    ? { code: 'INVALID_GOAL_RESPONSE' }
    : undefined

/**
 * The owner's goal (BE-USER-09, `GET /user/goal`), visible or not. Every
 * goal action is the signed-in owner's: origin check, a validated session,
 * and the viewer id the page rendered for (a different account in the
 * cookie is refused rather than edited).
 */
export async function getOwnGoalAction(
  viewerId: number
): Promise<ApiActionResult<CreatorGoal | null>> {
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(() => getOwnGoal(token.data), asGoalError, EXPOSE)
}

/** Creates or replaces the owner's goal (`PUT /user/goal`). */
export async function saveOwnGoalAction(
  viewerId: number,
  input: GoalPayload
): Promise<ApiActionResult<CreatorGoal>> {
  const parsed = goalPayloadSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => putOwnGoal(token.data, parsed.data),
    asGoalError,
    EXPOSE
  )
}

/** Removes the owner's goal (`DELETE /user/goal`, idempotent). */
export async function deleteOwnGoalAction(
  viewerId: number
): Promise<ApiActionResult<null>> {
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    async () => {
      await deleteOwnGoal(token.data)
      return null
    },
    undefined,
    EXPOSE
  )
}

/**
 * Replaces the goal's image (`POST /user/goal/image`, BE-USER-11). `form`
 * carries one part, `image`, of an allowed type and size; a preset is sent
 * the same way, as a file.
 */
export async function uploadOwnGoalImageAction(
  viewerId: number,
  form: FormData
): Promise<ApiActionResult<CreatorGoal>> {
  const image = form.get('image')
  if (!(image instanceof File) || profileImageProblem(image) !== null) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => uploadOwnGoalImage(token.data, image),
    asGoalError,
    EXPOSE
  )
}

/** Removes the goal's image (`DELETE /user/goal/image`, idempotent). */
export async function deleteOwnGoalImageAction(
  viewerId: number
): Promise<ApiActionResult<CreatorGoal>> {
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(() => deleteOwnGoalImage(token.data), asGoalError, EXPOSE)
}

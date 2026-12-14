'use server'

import { authorizedViewerToken } from '@/features/auth/server'
import {
  deleteOwnGoal,
  deleteOwnGoalImage,
  getOwnGoal,
  getOwnGoalsSummary,
  listOwnGoals,
  postOwnGoal,
  postOwnGoalStatus,
  putOwnGoal,
  putOwnGoalById,
  uploadOwnGoalImage,
} from '@/features/creator-page/api/creator-page-api'
import { profileImageProblem } from '@/features/creator-page/lib/profile-image'
import {
  GOALS_QUERY_MAX,
  InvalidGoalResponseError,
  goalPayloadSchema,
} from '@/features/creator-page/schemas/goal'
import {
  GOAL_STATUSES,
  type CreatorGoal,
  type CreatorGoalStatus,
  type GoalPayload,
  type GoalsPage,
  type GoalsSummary,
} from '@/features/creator-page/types/creator-page'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'
import { isOneOf } from '@/lib/utils'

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

/** Cancels the current goal (`DELETE /user/goal`, idempotent). */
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

const isGoalId = (id: number) => Number.isSafeInteger(id) && id > 0

const INVALID_REQUEST = {
  ok: false,
  status: 400,
  code: 'INVALID_REQUEST',
} as const

/** The goal history (`GET /user/goals`), filtered on the server. */
export async function listOwnGoalsAction(
  viewerId: number,
  input: { status?: CreatorGoalStatus; q: string; page: number }
): Promise<ApiActionResult<GoalsPage>> {
  const { status, q, page } = input
  if (
    (status !== undefined && !isOneOf(GOAL_STATUSES, status)) ||
    typeof q !== 'string' ||
    q.length > GOALS_QUERY_MAX ||
    !isGoalId(page)
  ) {
    return INVALID_REQUEST
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () =>
      listOwnGoals(token.data, {
        page,
        ...(status ? { status } : {}),
        ...(q ? { q } : {}),
      }),
    asGoalError,
    EXPOSE
  )
}

export async function getOwnGoalsSummaryAction(
  viewerId: number
): Promise<ApiActionResult<GoalsSummary>> {
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(() => getOwnGoalsSummary(token.data), asGoalError, EXPOSE)
}

/** A goal beside the current one (`POST /user/goals`). */
export async function createOwnGoalAction(
  viewerId: number,
  input: GoalPayload
): Promise<ApiActionResult<CreatorGoal>> {
  const parsed = goalPayloadSchema.safeParse(input)
  if (!parsed.success) return INVALID_REQUEST
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => postOwnGoal(token.data, parsed.data),
    asGoalError,
    EXPOSE
  )
}

/** Edits one goal of the page (`PUT /user/goals/:id`). */
export async function updateOwnGoalAction(
  viewerId: number,
  goalId: number,
  input: GoalPayload
): Promise<ApiActionResult<CreatorGoal>> {
  const parsed = goalPayloadSchema.safeParse(input)
  if (!parsed.success || !isGoalId(goalId)) return INVALID_REQUEST
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => putOwnGoalById(token.data, goalId, parsed.data),
    asGoalError,
    EXPOSE
  )
}

/** A lifecycle step (`POST /user/goals/:id/status`). */
export async function setOwnGoalStatusAction(
  viewerId: number,
  goalId: number,
  status: CreatorGoalStatus
): Promise<ApiActionResult<CreatorGoal>> {
  if (!isGoalId(goalId) || !isOneOf(GOAL_STATUSES, status)) {
    return INVALID_REQUEST
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => postOwnGoalStatus(token.data, goalId, status),
    asGoalError,
    EXPOSE
  )
}

/**
 * Replaces a goal's image (`POST /user/goals/:id/image`). `form` carries one
 * part, `image`, of an allowed type and size; a preset is sent the same way,
 * as a file.
 */
export async function uploadOwnGoalImageAction(
  viewerId: number,
  goalId: number,
  form: FormData
): Promise<ApiActionResult<CreatorGoal>> {
  const image = form.get('image')
  if (
    !isGoalId(goalId) ||
    !(image instanceof File) ||
    profileImageProblem(image) !== null
  ) {
    return INVALID_REQUEST
  }
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => uploadOwnGoalImage(token.data, goalId, image),
    asGoalError,
    EXPOSE
  )
}

/** Removes a goal's image (`DELETE /user/goals/:id/image`, idempotent). */
export async function deleteOwnGoalImageAction(
  viewerId: number,
  goalId: number
): Promise<ApiActionResult<CreatorGoal>> {
  if (!isGoalId(goalId)) return INVALID_REQUEST
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => deleteOwnGoalImage(token.data, goalId),
    asGoalError,
    EXPOSE
  )
}

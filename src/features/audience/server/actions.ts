'use server'

import {
  blockMember,
  getAudienceMetrics,
  getAudienceSummary,
  getAudienceTiers,
  getTierChanges,
  listAudience,
  listBlocked,
  unblockMember,
} from '@/features/audience/api/audience-api'
import {
  audienceRequestSchema,
  blockedRequestSchema,
  blockPayloadSchema,
  InvalidAudienceResponseError,
  memberIdSchema,
  metricsRequestSchema,
} from '@/features/audience/schemas/audience'
import type {
  AudienceFilters,
  AudienceMember,
  AudienceMetrics,
  AudienceSummary,
  AudienceTiers,
  BlockedMember,
  BlockPayload,
  MetricsPeriod,
  MetricsWindow,
  Page,
  TierChanges,
} from '@/features/audience/types/audience'
import { authorizedViewerToken } from '@/features/auth/server'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

/**
 * Audience (FE-AUD-01): every read and write is the signed-in account's own
 * page — the back-end takes it from the token. Each action checks the origin
 * and the session it rendered for, and re-checks what reaches the API.
 */
async function withToken<T>(
  viewerId: number,
  operation: (token: string) => Promise<T>
): Promise<ApiActionResult<T>> {
  const token = await authorizedViewerToken(viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => operation(token.data),
    (error) =>
      error instanceof InvalidAudienceResponseError
        ? { code: 'INVALID_AUDIENCE_RESPONSE' }
        : undefined
  )
}

const invalidRequest = {
  ok: false,
  status: 400,
  code: 'INVALID_REQUEST',
} as const

export async function listAudienceAction(
  viewerId: number,
  page: number,
  pageSize: number,
  filters: AudienceFilters
): Promise<ApiActionResult<Page<AudienceMember>>> {
  const parsed = audienceRequestSchema.safeParse({ page, pageSize, filters })
  if (!parsed.success) return invalidRequest
  const request = parsed.data
  return withToken(viewerId, (token) =>
    listAudience(token, request.page, request.pageSize, request.filters)
  )
}

export async function getAudienceSummaryAction(
  viewerId: number
): Promise<ApiActionResult<AudienceSummary>> {
  return withToken(viewerId, getAudienceSummary)
}

export async function getAudienceMetricsAction(
  viewerId: number,
  window: MetricsWindow,
  period: MetricsPeriod
): Promise<ApiActionResult<AudienceMetrics>> {
  const parsed = metricsRequestSchema.safeParse({ window, period })
  if (!parsed.success) return invalidRequest
  return withToken(viewerId, (token) =>
    getAudienceMetrics(token, parsed.data.window, parsed.data.period)
  )
}

export async function getAudienceTiersAction(
  viewerId: number
): Promise<ApiActionResult<AudienceTiers>> {
  return withToken(viewerId, getAudienceTiers)
}

export async function getTierChangesAction(
  viewerId: number
): Promise<ApiActionResult<TierChanges>> {
  return withToken(viewerId, getTierChanges)
}

export async function listBlockedAction(
  viewerId: number,
  page: number,
  q: string
): Promise<ApiActionResult<Page<BlockedMember>>> {
  const parsed = blockedRequestSchema.safeParse({ page, q })
  if (!parsed.success) return invalidRequest
  const request = parsed.data
  return withToken(viewerId, (token) =>
    listBlocked(token, request.page, request.q)
  )
}

export async function blockMemberAction(
  viewerId: number,
  input: BlockPayload
): Promise<ApiActionResult<null>> {
  const parsed = blockPayloadSchema.safeParse(input)
  if (!parsed.success) return invalidRequest
  const { userId, blockReason } = parsed.data
  return withToken(viewerId, async (token) => {
    await blockMember(token, {
      userId,
      ...(blockReason ? { blockReason } : {}),
    })
    return null
  })
}

export async function unblockMemberAction(
  viewerId: number,
  userId: number
): Promise<ApiActionResult<null>> {
  const parsed = memberIdSchema.safeParse(userId)
  if (!parsed.success) return invalidRequest
  return withToken(viewerId, async (token) => {
    await unblockMember(token, parsed.data)
    return null
  })
}

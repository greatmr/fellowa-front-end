import 'server-only'

import {
  parseAudiencePage,
  parseAudienceSummary,
  parseBlockedPage,
} from '@/features/audience/schemas/audience'
import type {
  AudienceFilters,
  AudienceMember,
  AudienceSummary,
  BlockedMember,
  BlockPayload,
  Page,
} from '@/features/audience/types/audience'
import { apiDelete, apiGet, apiPost, withBearer } from '@/lib/api/client'

/**
 * `GET /subscription/audience` (BE-SUBS-13). The page is the caller's own,
 * from the token; an account with no page gets an empty list. Only the
 * filters that are set reach the query string.
 */
export async function listAudience(
  token: string,
  page: number,
  pageSize: number,
  filters: AudienceFilters
): Promise<Page<AudienceMember>> {
  const q = filters.q?.trim()
  return parseAudiencePage(
    await apiGet<unknown>('/subscription/audience', {
      ...withBearer(token),
      params: {
        page,
        pageSize,
        sort: filters.sort,
        ...(q ? { q } : {}),
        ...(filters.source ? { source: filters.source } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.tierId === undefined
          ? {}
          : { tierId: String(filters.tierId) }),
        ...(filters.newThisMonth ? { newThisMonth: 'true' } : {}),
      },
    })
  )
}

/** `GET /subscription/audience/summary`: every figure summed on the server. */
export async function getAudienceSummary(
  token: string
): Promise<AudienceSummary> {
  return parseAudienceSummary(
    await apiGet<unknown>('/subscription/audience/summary', withBearer(token))
  )
}

/** `GET /subscription/block` (BE-SUBS-14): the caller's blocks, newest first. */
export async function listBlocked(
  token: string,
  page: number,
  q: string | undefined
): Promise<Page<BlockedMember>> {
  const search = q?.trim()
  return parseBlockedPage(
    await apiGet<unknown>('/subscription/block', {
      ...withBearer(token),
      params: { page, ...(search ? { q: search } : {}) },
    })
  )
}

/**
 * `POST /subscription/block`: only someone who follows, holds a current
 * membership or is already blocked; anyone else is 404
 * `SUB_FOLLOW_NOT_FOUND` (Q-25). A repeat changes only the reason.
 */
export async function blockMember(
  token: string,
  payload: BlockPayload
): Promise<void> {
  await apiPost<unknown, BlockPayload>(
    '/subscription/block',
    payload,
    withBearer(token)
  )
}

/** `DELETE /subscription/block?userId=`: 404 `SUB_BLOCK_NOT_FOUND` if not blocked. */
export async function unblockMember(
  token: string,
  userId: number
): Promise<void> {
  await apiDelete<unknown>('/subscription/block', {
    ...withBearer(token),
    params: { userId },
  })
}

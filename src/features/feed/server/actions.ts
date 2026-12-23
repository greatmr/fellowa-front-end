'use server'

import { z } from 'zod'

import { authorizedViewerToken } from '@/features/auth/server'
import { getFeedPage } from '@/features/feed/api/feed-api'
import { InvalidFeedResponseError } from '@/features/feed/schemas/feed'
import { FEED_SCOPES, type FeedPage } from '@/features/feed/types/feed'
import { runApiAction, type ApiActionResult } from '@/lib/api/action-result'

const inputSchema = z.object({
  viewerId: z.number().int().positive().safe(),
  page: z.number().int().positive().max(1000),
  scope: z.enum(FEED_SCOPES),
})

/** One page of the signed-in viewer's feed; the token is the viewer's own. */
export async function loadFeedPageAction(
  viewerId: number,
  page: number,
  scope: string
): Promise<ApiActionResult<FeedPage>> {
  const input = inputSchema.safeParse({ viewerId, page, scope })
  if (!input.success) return { ok: false, status: 400, code: 'INVALID_REQUEST' }
  const token = await authorizedViewerToken(input.data.viewerId)
  if (!token.ok) return token
  return runApiAction(
    () => getFeedPage(token.data, input.data.page, input.data.scope),
    (error) =>
      error instanceof InvalidFeedResponseError
        ? { code: 'INVALID_FEED_RESPONSE' }
        : undefined
  )
}

import { z } from 'zod'

import { parseReaderPost } from '@/features/post-reader/schemas/reader-post'
import type { CreatorPost } from '@/features/creator-page/types/creator-page'
import type { FeedPost } from '@/features/feed/types/feed'
import { parseEnvelope } from '@/lib/api/envelope'

export class InvalidFeedResponseError extends Error {
  constructor() {
    super('Invalid feed response')
    this.name = 'InvalidFeedResponseError'
  }
}

const invalid = () => new InvalidFeedResponseError()

const rawFeedSchema = z.object({
  items: z.array(z.unknown()),
  page: z.object({
    count: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
    next: z.number().int().positive().nullable(),
  }),
})

/**
 * `GET /feed` (BE-FEED-01). Each item is the signed-in post projection, so
 * it goes through the reader's own parse: only the keys its access level
 * carries survive, and a locked post can never hold a body.
 */
export function parseFeedPage(value: unknown): {
  items: FeedPost[]
  total: number
  nextPage: number | null
} {
  const raw = parseEnvelope(rawFeedSchema, value, invalid)
  const items = raw.items.map((item): FeedPost => {
    const read = parseReaderPost({ data: item, errors: null })
    const common = {
      id: read.id,
      title: read.title,
      createdAt: read.createdAt,
      requiredTiers: read.requiredTiers,
    }
    const post: CreatorPost =
      read.access === 'TEASER'
        ? { ...common, access: 'TEASER', textPreview: read.textPreview }
        : { ...common, access: read.access, body: read.body }
    return {
      creatorId: read.creatorId,
      type: read.type,
      hasAttachment: read.access === 'FULL' && read.attachments.length > 0,
      post,
    }
  })
  return { items, total: raw.page.total, nextPage: raw.page.next }
}

/**
 * `GET /landing/creators/:id/posts` items as `publicPostFields` +
 * `applyContentAccess` build them for an anonymous viewer (Q-51, Q-57,
 * BE-CONT-13, BE-CONT-17; back-end `test/landing-anonymous-posts.e2e-spec.ts`).
 * The marker words let a test prove what is absent from the document.
 */
export const FREE_BODY = 'FREEBODY the whole public post'
export const OPEN_PART = 'OPENPART the free opening'
export const PREVIEW = 'PREVIEWTEXT what the owner typed'

const CREATOR_ID = 4

/**
 * One `requiredTiers` entry (BE-CONT-17): `title`, not `name`; `price` integer
 * Toman as `creators/:id/tiers` lists it.
 */
export const GOLD_TIER = { id: 3, title: 'طلایی', price: 120_000 }
export const SILVER_TIER = { id: 2, title: 'نقره‌ای', price: 250_000 }

const row = (id: number) => ({
  id,
  creatorId: CREATOR_ID,
  tags: null,
  createdAt: '2026-10-30T10:00:00.000Z',
  // Every level that names no plan sends `[]`.
  requiredTiers: [] as unknown[],
})

/** FULL: the body and its media (Q-57); never polls or the position. */
export function rawFull(id = 9, title = 'Hello world') {
  return {
    ...row(id),
    type: 'image',
    title,
    text: FREE_BODY,
    access: 'FULL',
    images: [{ id: 5, url: 'https://cdn.test/IMAGEKEY.png' }],
    videos: [],
    audios: [],
    links: [],
    attachments: [],
  }
}

/** PARTIAL: the opening up to the paywall; no media. */
export function rawPartial(
  id = 10,
  text: string | null = OPEN_PART,
  requiredTiers: unknown[] = []
) {
  const base = { ...row(id), type: 'text', title: 'Half open', requiredTiers }
  return text === null
    ? { ...base, access: 'PARTIAL' }
    : { ...base, text, access: 'PARTIAL' }
}

/**
 * TEASER: only the owner's preview, if any. `requiredTiers` names the plans of
 * a `selected_tiers` post, cheapest first.
 */
export function rawTeaser(
  id = 11,
  textPreview: string | null = PREVIEW,
  requiredTiers: unknown[] = []
) {
  const base = {
    ...row(id),
    type: 'video',
    title: 'Members video',
    requiredTiers,
  }
  return textPreview === null
    ? { ...base, access: 'TEASER' }
    : { ...base, textPreview, access: 'TEASER' }
}

export function rawPostPage(
  items: unknown[],
  {
    total = items.length,
    next = null,
  }: { total?: number; next?: number | null } = {}
) {
  return { items, page: { count: items.length, total, next } }
}

export const ok = (data: unknown) => ({ data, errors: null })

/**
 * One `PublicCollection` (`GET /landing/creators/:id/collections`,
 * BE-CONT-15): no `pageId`, no `updatedAt`.
 */
export function rawCollection(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    title: 'Podcast',
    description: 'Weekly episodes',
    postCount: 3,
    createdAt: '2026-11-22T08:00:00.000Z',
    ...overrides,
  }
}

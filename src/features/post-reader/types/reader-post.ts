import type { PostRequiredTier } from '@/features/tiers'
import type { PostBody } from '@/lib/post-body'

/**
 * One post as its reader may see it (FE-CONT-01), from `GET /landing/posts/:id`
 * (anonymous) or `GET /content/:id` (signed in). The backend decides `access`
 * per viewer and sends only what that level permits (Q-09, Q-51, ADR-0003);
 * each variant below holds only the keys that level carries, so nothing gated
 * can be passed on even if a response held more.
 *
 * DENY never arrives as a body: both routes answer 404, and the reader shows
 * "not found".
 */
export type ReaderPost = FullReaderPost | PartialReaderPost | TeaserReaderPost

type ReaderPostBase = {
  id: number
  /**
   * The account that owns the post's page, the id `/creators/:id` takes
   * (BE-CONT-13). Said at every level: whose post it is is not gated.
   */
  creatorId: number
  /** What the post holds (`text`, `image`, `video`, …); said at every level. */
  type: string
  title: string
  createdAt: string
  /**
   * BE-CONT-17: the live plans a `selected_tiers` post is for, cheapest
   * first; `[]` otherwise and on `GET /content/:id`, which does not send it.
   * Public data for the gate's wording; it never decides what is shown.
   */
  requiredTiers: PostRequiredTier[]
}

export type ReaderFile = { id: number; url: string | null }

/** One image or video of a gallery post, in the owner's order (BE-CONT-19). */
export type ReaderGalleryItem = {
  id: number
  kind: 'image' | 'video'
  url: string | null
  playbackUrl: string | null
  caption: string | null
}

export type FullReaderPost = ReaderPostBase & {
  access: 'FULL'
  /** `text` in its `bodyFormat` (Q-83); `null` without a body. */
  body: PostBody | null
  images: ReaderFile[]
  /** Images and videos in order with captions; `[]` from an older server. */
  gallery: ReaderGalleryItem[]
  attachments: ReaderFile[]
  links: { id: number; url: string | null }[]
  /**
   * `playbackUrl` (BE-CONT-16): an http(s) URL for a file in object storage,
   * `null` for an Arvan asset (no Arvan playback yet). Only FULL carries it.
   */
  videos: { id: number; playbackUrl: string | null }[]
  /** As for videos; `ready` is `audios[].status`. */
  audios: { id: number; ready: boolean; playbackUrl: string | null }[]
  /** Only `GET /content/:id` sends polls; landing never does (Q-57). */
  poll: { id: number; options: { id: number; label: string }[] } | null
}

export type PartialReaderPost = ReaderPostBase & {
  access: 'PARTIAL'
  /**
   * The body up to the paywall, cut on the server (whole blocks for `html`);
   * `null` at position 0.
   */
  body: PostBody | null
}

export type TeaserReaderPost = ReaderPostBase & {
  access: 'TEASER'
  /** What the owner typed as a preview, never made from the body. */
  textPreview: string | null
}

/** Which endpoint answered: the signed-in read, or the anonymous one. */
export type ReaderViewer = 'anonymous' | 'signedIn'

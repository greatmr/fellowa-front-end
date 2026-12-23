import {
  blockCount,
  plainPostToHtmlParts,
  splitAtBlock,
} from '@/features/posts/lib/rich-body'
import type {
  PostGalleryItem,
  PostMedia,
  PostStatusInput,
  PostVisibilityPayload,
  PostWriteKind,
  PostWritePayload,
  SavePostInput,
  OwnerPost,
} from '@/features/posts/types/post'

/**
 * Tiers a limited post is for. The owner's post read carries no tier ids
 * (`formatForOwner`), so an edit cannot show them: `keep` leaves the links as
 * they are (`tireIds` left out), `pick` replaces them with `ids`.
 */
export type TierSelection = { mode: 'keep' } | { mode: 'pick'; ids: number[] }

/**
 * One item of the gallery block (BE-CONT-19): an image or a video with its
 * caption, in the order it will be shown. A save sends the whole list.
 */
export type DraftGalleryItem = {
  id: number
  kind: 'image' | 'video'
  /** An image's address. */
  url: string | null
  /** A video's file name. */
  name: string | null
  /** As typed; blank is none. */
  caption: string
  /** The thumbnail already stored, shown until a new one is picked. */
  coverUrl: string | null
  /**
   * A video thumbnail uploaded in this session (`image-file`): a number is
   * sent as `coverId`, `null` removes the stored one, `undefined` keeps it.
   */
  coverId?: number | null
  /** The new thumbnail's address, for the preview. */
  pickedCoverUrl?: string | null
  /** Already on this post, or only uploaded and waiting for the save. */
  attached: boolean
}

/**
 * The one block under the text (FQ-30: one block per post). `attachment` is
 * the design's «فایل پیوست» tab: files on a text post (they upload through
 * their own route, so the post itself saves as text).
 */
export type PostMediaKind = 'gallery' | 'audio' | 'poll' | 'attachment'

/**
 * Who can read the post (`ComposerView.tsx:1765-1833` @ a20b536): everyone,
 * every member of any tier (BE-CONT-20 `paid_members`), or chosen tiers.
 */
export type PostAccess = 'free' | 'members' | 'tiers'

export type DraftUpload = PostMedia & {
  /** Already on this post, or finalized and waiting for the save to claim it. */
  attached: boolean
  /** An audio cover uploaded in this session; see `DraftGalleryItem.coverId`. */
  coverId?: number | null
  pickedCoverUrl?: string | null
}

export type DraftPoll = {
  /** As typed; blank ones are dropped when saving. */
  options: string[]
  multiSelect: boolean
  /** The stored closing time, resent untouched unless a duration is picked. */
  closesAt: string | null
  /**
   * The duration picked in the block (the design's «مدت اعتبار»): the closing
   * time is that many days after the save. `null` keeps `closesAt`.
   */
  closesInDays: number | null
}

/** Options a published poll needs ([PROP]: the API takes any number). */
export const MIN_POLL_OPTIONS = 2
/** The design's limit (`ComposerView.tsx` «n از ۶ گزینه»); the API sets none. */
export const MAX_POLL_OPTIONS = 6
/** The design's duration choices, in days; 3 is its default. */
export const POLL_DURATIONS = [1, 2, 3, 7, 14] as const
export const DEFAULT_POLL_DAYS = 3

export type PostDraft = {
  title: string
  /**
   * The body as HTML, or the part before the paywall divider (FE-POST-03).
   * Written by the rich editor (or, at the start, the stored body); sent to
   * the server to sanitise, never rendered as HTML from here.
   */
  before: string
  /** The part after the divider, as HTML; `null` when there is no divider. */
  after: string | null
  access: PostAccess
  tiers: TierSelection
  /**
   * The teaser non-members see instead of the body's start
   * (`visibility.textPreview`); blank is none. Sent only when not free.
   */
  textPreview: string
  /** The gallery block's items, in order (images and videos). */
  gallery: DraftGalleryItem[]
  /** `null`: a text post, or a new post whose block is not chosen yet. */
  media: PostMediaKind | null
  /** The video or audio, once finalized. */
  upload: DraftUpload | null
  poll: DraftPoll
}

export type SaveIntent = 'publish' | 'draft'
export type DraftProblem = 'title' | 'tiers' | 'media' | 'poll'

/** Every type the composer writes; `link` has no composer (no design). */
export function isEditableType(type: string): boolean {
  return ['text', 'image', 'video', 'audio', 'poll'].includes(type)
}

function mediaKindOf(post: OwnerPost): PostMediaKind | null {
  const { type } = post
  if (type === 'image' || type === 'video') return 'gallery'
  if (type === 'audio' || type === 'poll') return type
  return post.attachments.length > 0 ? 'attachment' : null
}

export function accessOf(post: OwnerPost): PostAccess {
  if (post.isPublic) return 'free'
  return post.audience === 'paid_members' ? 'members' : 'tiers'
}

/**
 * The saved gallery as draft items. A server older than BE-CONT-19 sends no
 * `gallery`: its images and videos are listed in that order, uncaptioned.
 */
export function galleryFromPost(post: OwnerPost): DraftGalleryItem[] {
  const items: PostGalleryItem[] =
    post.gallery.length > 0
      ? post.gallery
      : [
          ...post.images.map((image): PostGalleryItem => ({
            id: image.id,
            kind: 'image',
            url: image.url,
            playbackUrl: null,
            coverUrl: null,
            caption: null,
            name: null,
          })),
          ...post.videos.map((video): PostGalleryItem => ({
            id: video.id,
            kind: 'video',
            url: null,
            playbackUrl: video.playbackUrl,
            coverUrl: video.coverUrl,
            caption: null,
            name: video.name,
          })),
        ]
  return items.map((item) => ({
    id: item.id,
    kind: item.kind,
    url: item.url,
    name: item.name,
    caption: item.caption ?? '',
    coverUrl: item.coverUrl,
    attached: true,
  }))
}

/** The saved audio; a post has one (FQ-30), the first is shown. */
export function savedUpload(post: OwnerPost): DraftUpload | null {
  const media = post.audios[0]
  return media && post.type === 'audio' ? { ...media, attached: true } : null
}

export function emptyPoll(): DraftPoll {
  return {
    options: Array.from({ length: MIN_POLL_OPTIONS }, () => ''),
    multiSelect: false,
    closesAt: null,
    closesInDays: DEFAULT_POLL_DAYS,
  }
}

function pollFromPost(post: OwnerPost): DraftPoll {
  if (!post.poll) return emptyPoll()
  const options = post.poll.options.map((option) => option.label)
  // A draft may have been saved with fewer; the editor always shows two.
  while (options.length < MIN_POLL_OPTIONS) options.push('')
  return {
    options,
    multiSelect: post.poll.multiSelect,
    closesAt: post.poll.closesAt,
    closesInDays: null,
  }
}

/** The options a save sends: trimmed, blanks dropped. */
export function pollOptionsOf(poll: DraftPoll): string[] {
  return poll.options.map((option) => option.trim()).filter(Boolean)
}

export function emptyPostDraft(): PostDraft {
  return {
    title: '',
    before: '',
    after: null,
    access: 'free',
    tiers: { mode: 'pick', ids: [] },
    textPreview: '',
    gallery: [],
    media: null,
    upload: null,
    poll: emptyPoll(),
  }
}

/**
 * The body in the editor's two parts. An `html` body splits at its block
 * index (Q-83). A `plain` one is converted in memory: split at its code-point
 * offset (Q-19) and made into paragraphs; it is stored as `html` only when
 * the owner saves (Q-83 option a), never on open.
 */
function bodyParts(post: OwnerPost): { before: string; after: string | null } {
  if (post.bodyFormat === 'plain')
    return plainPostToHtmlParts(post.text, post.paywallPosition)
  return post.paywallPosition === null
    ? { before: post.text, after: null }
    : splitAtBlock(post.text, post.paywallPosition)
}

export function draftFromPost(post: OwnerPost): PostDraft {
  const parts = bodyParts(post)
  return {
    title: post.title,
    before: parts.before,
    after: parts.after,
    access: accessOf(post),
    // A members post names no tier, so there is nothing to keep.
    tiers:
      accessOf(post) === 'tiers' ? { mode: 'keep' } : { mode: 'pick', ids: [] },
    textPreview: post.textPreview ?? '',
    gallery: galleryFromPost(post),
    media: mediaKindOf(post),
    upload: savedUpload(post),
    poll: pollFromPost(post),
  }
}

/**
 * What stops a save, checked first as UX; the server checks again. A draft
 * may wait for its tiers (O-4 applies on publish only).
 */
export function draftProblems(
  draft: PostDraft,
  intent: SaveIntent
): DraftProblem[] {
  const problems: DraftProblem[] = []
  if (!draft.title.trim()) problems.push('title')
  if (
    intent === 'publish' &&
    draft.access === 'tiers' &&
    draft.tiers.mode === 'pick' &&
    draft.tiers.ids.length === 0
  ) {
    problems.push('tiers')
  }
  if (intent === 'publish') {
    if (draft.media === 'audio' && !draft.upload) problems.push('media')
    if (
      draft.media === 'poll' &&
      pollOptionsOf(draft.poll).length < MIN_POLL_OPTIONS
    )
      problems.push('poll')
  }
  return problems
}

export function postText(draft: PostDraft): string {
  return draft.before + (draft.after ?? '')
}

/**
 * The index of the first gated top-level block (Q-83), counted as the server
 * counts it. No paywall when no block follows the divider: a position at the
 * end gates nothing, yet would still mark a public post as paywalled (it then
 * leaves the landing lists, api.md → Q-31).
 */
export function paywallPositionOf(draft: PostDraft): number | null {
  if (draft.after === null || blockCount(draft.after) === 0) return null
  return blockCount(draft.before)
}

/**
 * The visibility a write sends. A PUT replaces the stored one, so the preview
 * and early-access date the panel does not edit are resent, and a published
 * post keeps its date (no date would publish it again "now").
 */
export function visibilityFor(
  access: PostAccess,
  intent: SaveIntent,
  saved: OwnerPost | null,
  /** The composer's teaser; left out, the stored one is resent. */
  textPreview?: string
): PostVisibilityPayload {
  const visibility: PostVisibilityPayload = { type: access === 'free' }
  if (access !== 'free')
    visibility.audience =
      access === 'members' ? 'paid_members' : 'selected_tiers'
  if (intent === 'draft') visibility.isDraft = true
  else if (saved?.publishedAt) visibility.datePublished = saved.publishedAt
  const teaser =
    textPreview === undefined ? saved?.textPreview : textPreview.trim()
  // A free post shows its whole body: no teaser to keep.
  if (teaser && access !== 'free') visibility.textPreview = teaser
  if (saved?.dateEarly) {
    visibility.earlyAccess = true
    visibility.dateEarly = saved.dateEarly
  }
  return visibility
}

function tierIdsFor(draft: PostDraft): number[] | undefined {
  // A free or members post drops its links; they would do nothing (api.md →
  // Mapping, BE-CONT-20).
  if (draft.access !== 'tiers') return []
  return draft.tiers.mode === 'keep' ? undefined : draft.tiers.ids
}

/**
 * The route a save goes to. A post created through a media route with no
 * media yet reads `text` (api.md), so an empty image block saves as text.
 */
function writeKindOf(draft: PostDraft, saved: OwnerPost | null): PostWriteKind {
  if (draft.media === 'poll' || draft.media === 'audio') return draft.media
  // An emptied gallery still goes to its route, which detaches what is left.
  const savedGallery = saved?.type === 'image' || saved?.type === 'video'
  return draft.gallery.length > 0 || savedGallery ? 'gallery' : 'text'
}

/** The route's own keys (`Create{Image,Video,Audio,Poll}ContentDto`). */
function mediaPayload(
  kind: PostWriteKind,
  draft: PostDraft
): Partial<PostWritePayload> {
  switch (kind) {
    case 'gallery':
      return {
        items: draft.gallery.map((item) => ({
          mediaId: item.id,
          caption: item.caption.trim() ? item.caption.trim() : null,
          // Only a video has a thumbnail; the server ignores it on an image.
          ...(item.kind === 'video' && item.coverId !== undefined
            ? { coverId: item.coverId }
            : {}),
        })),
      }
    case 'image':
    case 'video':
      return {}
    case 'audio': {
      // Only a new upload: the route attaches, it never replaces, so resending
      // the saved id would do nothing and a second id would add a second file.
      const upload = draft.upload
      if (!upload) return {}
      return {
        ...(upload.attached ? {} : { audioId: upload.id }),
        ...(upload.coverId !== undefined ? { coverId: upload.coverId } : {}),
      }
    }
    case 'poll':
      return {
        options: pollOptionsOf(draft.poll).map((option) => ({ option })),
        typeSelect: draft.poll.multiSelect,
        // A PUT clears the closing time when it is left out.
        ...(draft.poll.closesInDays !== null
          ? {
              endDataPublished: new Date(
                Date.now() + draft.poll.closesInDays * 86_400_000
              ).toISOString(),
            }
          : draft.poll.closesAt
            ? { endDataPublished: draft.poll.closesAt }
            : {}),
      }
    case 'text':
      return {}
  }
}

export function saveInputFromDraft(
  draft: PostDraft,
  intent: SaveIntent,
  saved: OwnerPost | null
): SavePostInput {
  const kind = writeKindOf(draft, saved)
  const tireIds = tierIdsFor(draft)
  return {
    ...(saved ? { postId: saved.id } : {}),
    kind,
    payload: {
      title: draft.title.trim(),
      text: postText(draft),
      // Explicit: left out, an update would keep a plain post plain.
      bodyFormat: 'html',
      paywallPosition: paywallPositionOf(draft),
      ...(tireIds ? { tireIds } : {}),
      visibility: visibilityFor(draft.access, intent, saved, draft.textPreview),
      ...mediaPayload(kind, draft),
    },
  }
}

/**
 * A row's publish or unpublish: the same PUT with only the title and a new
 * visibility, so the body, tiers, paywall and media stay as they are.
 */
export function statusInput(
  post: OwnerPost,
  intent: SaveIntent
): PostStatusInput {
  return {
    postId: post.id,
    title: post.title,
    visibility: visibilityFor(accessOf(post), intent, post),
  }
}

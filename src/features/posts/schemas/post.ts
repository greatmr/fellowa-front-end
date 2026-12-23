import { z } from 'zod'

import {
  MEDIA_UPLOAD_TYPES,
  MAX_MEDIA_UPLOAD_BYTES,
} from '@/features/posts/lib/media-upload-limits'
import type {
  MediaUploadSession,
  PostFile,
  PostAudience,
  PostMedia,
  OwnerPost,
} from '@/features/posts/types/post'
import { parseEnvelope } from '@/lib/api/envelope'
import { httpUrlOrNull } from '@/lib/url'

// ---- Limits from the back-end DTOs (`back-end/src/modules/content/dto`) ----

/** `CreateTextContentDto.title` @MaxLength(200), `post.title` varchar(200). */
export const MAX_POST_TITLE = 200
/** `PAYWALL_POSITION_MAX`: the `integer` column's upper limit. */
export const PAYWALL_POSITION_MAX = 2_147_483_647
/** `PollOptionItemDto.option` @MaxLength(160), `poll_option.label` varchar(160). */
export const MAX_POLL_OPTION = 160
/** `CreateGalleryContentDto.items` @ArrayMaxSize. */
export const MAX_GALLERY_ITEMS = 20
/** `GalleryItemDto.caption` @MaxLength. */
export const MAX_MEDIA_CAPTION = 300
/** `InitUploadDto.fileName` @MaxLength(255), `post_media.file_name`. */
export const MAX_UPLOAD_FILE_NAME = 255

export class InvalidPostResponseError extends Error {
  constructor() {
    super('Invalid post response')
    this.name = 'InvalidPostResponseError'
  }
}

const invalid = () => new InvalidPostResponseError()

const id = z.number().int().positive().safe()

const bodyFormatSchema = z.enum(['plain', 'html'])

// ---- Raw responses (`formatForOwner`, only the keys the panel reads) ------

const rawFileSchema = z.object({ id, url: z.string().nullable() })

/** `videos[]` / `audios[]` items (`formatMedia`); only the keys shown. */
const rawCloudMediaSchema = z.object({
  id,
  fileNameCloud: z.string().nullable(),
  // BE-CONT-19: a video's thumbnail, an audio's cover; absent from an older server.
  coverUrl: z.string().nullish(),
  // BE-CONT-16: the object-storage URL, `null` for an Arvan asset; absent
  // from a server older than it.
  playbackUrl: z.string().nullish(),
})

const rawGalleryItemSchema = z.object({
  id,
  kind: z.enum(['image', 'video']),
  url: z.string().nullish(),
  playbackUrl: z.string().nullish(),
  coverUrl: z.string().nullish(),
  caption: z.string().nullish(),
})

const rawPollSchema = z.object({
  typeSelect: z.boolean(),
  endDataPublished: z.string().nullable(),
  options: z.array(z.object({ id, option: z.string() })),
})

const rawPostSchema = z.object({
  id,
  type: z.string(),
  title: z.string(),
  text: z.string().nullable(),
  visibility: z.object({
    type: z.boolean(),
    datePublished: z.string().nullable(),
    dateEarly: z.string().nullish(),
    textPreview: z.string().nullish(),
    // BE-CONT-20; other access levels (`free_members`) read as unknown.
    audience: z.string().nullish(),
  }),
  images: z.array(rawFileSchema),
  // BE-CONT-19; absent from a server older than it.
  gallery: z.array(rawGalleryItemSchema).optional(),
  attachments: z.array(rawFileSchema),
  videos: z.array(rawCloudMediaSchema),
  audios: z.array(rawCloudMediaSchema),
  // At most one: `poll.post_id` is UNIQUE (api.md).
  polls: z.array(rawPollSchema).max(1),
  createdAt: z.string(),
  // Owner-only key (BE-CONT-04); every route here is the owner's.
  paywallPosition: z.number().int().nonnegative().nullable(),
  // BE-CONT-14. A server without it stores plain bodies only.
  bodyFormat: bodyFormatSchema.optional(),
  // BE-CONT-14, owner reads only.
  excerpt: z.string().nullish(),
  // BE-CONT-15, owner reads only.
  collectionIds: z.array(id).optional(),
})

type RawPost = z.infer<typeof rawPostSchema>

const toFile = (file: z.infer<typeof rawFileSchema>): PostFile => ({
  id: file.id,
  url: httpUrlOrNull(file.url),
})

const toMedia = (media: z.infer<typeof rawCloudMediaSchema>): PostMedia => ({
  id: media.id,
  name: media.fileNameCloud,
  playbackUrl: httpUrlOrNull(media.playbackUrl),
  coverUrl: httpUrlOrNull(media.coverUrl),
})

function audienceOf(value: string | null | undefined): PostAudience | null {
  return value === 'paid_members' || value === 'selected_tiers' ? value : null
}

function toPost(raw: RawPost): OwnerPost {
  const poll = raw.polls[0]
  return {
    id: raw.id,
    type: raw.type,
    title: raw.title,
    text: raw.text ?? '',
    bodyFormat: raw.bodyFormat ?? 'plain',
    excerpt: raw.excerpt ?? null,
    isPublic: raw.visibility.type,
    audience: raw.visibility.type ? null : audienceOf(raw.visibility.audience),
    publishedAt: raw.visibility.datePublished,
    createdAt: raw.createdAt,
    paywallPosition: raw.paywallPosition,
    textPreview: raw.visibility.textPreview ?? null,
    dateEarly: raw.visibility.dateEarly ?? null,
    images: raw.images.map(toFile),
    gallery: (raw.gallery ?? []).map((item) => ({
      id: item.id,
      kind: item.kind,
      url: httpUrlOrNull(item.url),
      playbackUrl: httpUrlOrNull(item.playbackUrl),
      coverUrl: httpUrlOrNull(item.coverUrl),
      caption: item.caption ?? null,
      name:
        raw.videos.find((video) => video.id === item.id)?.fileNameCloud ?? null,
    })),
    attachments: raw.attachments.map(toFile),
    videos: raw.videos.map(toMedia),
    audios: raw.audios.map(toMedia),
    poll: poll
      ? {
          multiSelect: poll.typeSelect,
          closesAt: poll.endDataPublished,
          options: poll.options.map((option) => ({
            id: option.id,
            label: option.option,
          })),
        }
      : null,
    collectionIds: raw.collectionIds ?? [],
  }
}

/** `GET /content`: the owner's posts, newest first, drafts included. */
export function parsePostList(value: unknown): OwnerPost[] {
  return parseEnvelope(z.array(rawPostSchema), value, invalid).map(toPost)
}

/** `GET /content/:id` and every create/update route (owner view). */
export function parsePost(value: unknown): OwnerPost {
  return toPost(parseEnvelope(rawPostSchema, value, invalid))
}

/** `POST /content/image-file`, `POST /content/:id/attachment`: `{id, url}`. */
export function parseUploadedFile(value: unknown): PostFile {
  return toFile(parseEnvelope(rawFileSchema, value, invalid))
}

/**
 * `POST /content/upload/init`: Arvan's answer spread, plus `fileId`,
 * `uploadToken` and, only when Arvan named one, `uploadUrl`. Without the URL
 * no chunk can be sent, so that answer is refused here as unusable.
 */
export function parseUploadSession(value: unknown): MediaUploadSession {
  return parseEnvelope(
    z.object({
      fileId: z.string().min(1),
      uploadUrl: z.string().min(1),
      uploadToken: z.string().min(1),
    }),
    value,
    invalid
  )
}

/** `POST /content/upload/chunk` answers with Arvan's body, unread here. */
export function parseUploadChunk(value: unknown): void {
  parseEnvelope(z.unknown(), value, invalid)
}

/**
 * `POST /content/upload/finalize-{video|audio}`: `{id, …, fileNameCloud,
 * status: 'Converting'}`, or on the object-storage path (BE-CONT-16)
 * `status: 'Ready'` and `playbackUrl`. `id` is what `videoId` / `audioId` take.
 */
export function parseFinalizedMedia(value: unknown): PostMedia {
  const data = parseEnvelope(
    z.object({
      id,
      fileNameCloud: z.string().nullish(),
      playbackUrl: z.string().nullish(),
    }),
    value,
    invalid
  )
  return {
    id: data.id,
    name: data.fileNameCloud ?? null,
    playbackUrl: httpUrlOrNull(data.playbackUrl),
    coverUrl: null,
  }
}

/** `DELETE` routes answer `{message}`. */
export function parseDeleted(value: unknown): void {
  parseEnvelope(z.object({ message: z.string() }), value, invalid)
}

// ---- Inputs the server actions accept (checked again before sending) ------

export const postIdSchema = id

const visibilitySchema = z
  .object({
    type: z.boolean(),
    audience: z.enum(['selected_tiers', 'paid_members']).optional(),
    isDraft: z.boolean().optional(),
    datePublished: z.iso.datetime({ offset: true }).optional(),
    textPreview: z.string().optional(),
    earlyAccess: z.boolean().optional(),
    dateEarly: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()

const titleSchema = z
  .string()
  .max(MAX_POST_TITLE)
  .refine((value) => value.trim().length > 0)

export const postWriteSchema = z
  .object({
    title: titleSchema,
    text: z.string(),
    bodyFormat: bodyFormatSchema,
    paywallPosition: z
      .number()
      .int()
      .min(0)
      .max(PAYWALL_POSITION_MAX)
      .nullable(),
    tireIds: z.array(id).optional(),
    visibility: visibilitySchema,
    imageIds: z.array(id).optional(),
    videoId: id.optional(),
    audioId: id.optional(),
    coverId: id.nullable().optional(),
    items: z
      .array(
        z
          .object({
            mediaId: id,
            caption: z.string().max(MAX_MEDIA_CAPTION).nullable(),
            coverId: id.nullable().optional(),
          })
          .strict()
      )
      .max(MAX_GALLERY_ITEMS)
      .optional(),
    options: z
      .array(
        z
          .object({
            option: z
              .string()
              .max(MAX_POLL_OPTION)
              .refine((value) => value.trim().length > 0),
          })
          .strict()
      )
      .optional(),
    typeSelect: z.boolean().optional(),
    endDataPublished: z.iso.datetime({ offset: true }).optional(),
    replaceMedia: z.boolean().optional(),
  })
  .strict()

const writeKindSchema = z.enum([
  'text',
  'image',
  'video',
  'audio',
  'poll',
  'gallery',
])

const pollKeys = ['options', 'typeSelect', 'endDataPublished'] as const

/** Each route's own keys, and none of another's (FQ-30: one media type). */
function keysFitKind(
  kind: z.infer<typeof writeKindSchema>,
  payload: z.infer<typeof postWriteSchema>
): boolean {
  if (kind !== 'image' && payload.imageIds) return false
  if (kind !== 'video' && payload.videoId !== undefined) return false
  if (kind !== 'audio' && payload.audioId !== undefined) return false
  if (kind !== 'audio' && payload.coverId !== undefined) return false
  if (kind !== 'gallery' && payload.items !== undefined) return false
  if (kind === 'gallery' && payload.items === undefined) return false
  const hasPollKeys = pollKeys.some((key) => payload[key] !== undefined)
  if (kind !== 'poll') return !hasPollKeys
  return payload.options !== undefined
}

export const savePostSchema = z
  .object({
    postId: id.optional(),
    kind: writeKindSchema,
    payload: postWriteSchema,
  })
  .strict()
  .refine((input) => keysFitKind(input.kind, input.payload))

export const mediaUploadStartSchema = z
  .object({
    fileName: z
      .string()
      .max(MAX_UPLOAD_FILE_NAME)
      .refine((value) => value.trim().length > 0),
    fileSize: z.number().int().min(1).max(MAX_MEDIA_UPLOAD_BYTES),
    fileType: z.enum(MEDIA_UPLOAD_TYPES),
  })
  .strict()

/** Opaque values from `upload/init`, bounded; the API checks them. */
const uploadValue = z.string().min(1).max(4096)

export const mediaUploadFinishSchema = z
  .object({
    kind: z.enum(['video', 'audio']),
    fileId: uploadValue,
    uploadToken: uploadValue,
  })
  .strict()

export const mediaChunkFieldsSchema = z
  .object({
    uploadUrl: uploadValue,
    uploadToken: uploadValue,
    // Fifteen digits, as `UploadChunkQueryDto.upload_offset`.
    offset: z.string().regex(/^\d{1,15}$/),
  })
  .strict()

export const postStatusSchema = z
  .object({
    postId: id,
    // Resent as stored; the server ignores a blank one on PUT.
    title: z.string().max(MAX_POST_TITLE),
    visibility: visibilitySchema,
  })
  .strict()

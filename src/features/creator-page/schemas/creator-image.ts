import { z } from 'zod'

import type {
  CreatorImage,
  CreatorImageKind,
} from '@/features/creator-page/types/creator-page'
import { parseEnvelope } from '@/lib/api/envelope'
import { httpUrlOrNull } from '@/lib/url'

/** `CREATOR_IMAGE_KINDS` (BE-USER-12). */
export const CREATOR_IMAGE_KINDS = [
  'avatar',
  'cover',
] as const satisfies readonly CreatorImageKind[]

/**
 * `CREATOR_IMAGE_CAP`: at most 5 images per kind (owner 2026-12-06). The
 * server counts again and answers 409 `USER_IMAGE_LIMIT_REACHED`.
 */
export const CREATOR_IMAGE_CAP = 5

export class InvalidCreatorImageResponseError extends Error {
  constructor() {
    super('Invalid creator image response')
    this.name = 'InvalidCreatorImageResponseError'
  }
}

const invalid = () => new InvalidCreatorImageResponseError()

export const creatorImageKindSchema = z.enum(CREATOR_IMAGE_KINDS)

/** A gallery image's id (`ParseIntPipe` on `:id`). */
export const creatorImageIdSchema = z.number().int().positive().safe()

const rawCreatorImageSchema = z.object({
  id: creatorImageIdSchema,
  kind: creatorImageKindSchema,
  // Anything but an absolute http(s) URL is never rendered.
  url: z.string().transform(httpUrlOrNull),
  isCurrent: z.boolean(),
  createdAt: z.string(),
})

type RawCreatorImage = z.output<typeof rawCreatorImageSchema>

const hasUrl = (
  image: RawCreatorImage
): image is RawCreatorImage & { url: string } => image.url !== null

/**
 * `GET /user/images?kind=` (BE-USER-12): the gallery, newest first, as the
 * server ordered it. An image without a usable URL is left out; an image of
 * another kind makes the answer invalid.
 */
export function parseCreatorImages(
  value: unknown,
  kind: CreatorImageKind
): CreatorImage[] {
  const images = parseEnvelope(z.array(rawCreatorImageSchema), value, invalid)
  if (images.some((image) => image.kind !== kind)) throw invalid()
  return images.filter(hasUrl)
}

/** `POST /user/images` and `PUT /user/images/:id/current`: one image. */
export function parseCreatorImage(value: unknown): CreatorImage {
  const image = parseEnvelope(rawCreatorImageSchema, value, invalid)
  if (!hasUrl(image)) throw invalid()
  return image
}

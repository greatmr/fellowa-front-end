import { MAX_TIER_COVER_BYTES, TIER_COVER_TYPES } from '@/features/tiers'

/**
 * Avatar and cover uploads (`POST /user/images`, BE-USER-12) follow the back-end's one
 * image policy, `IMAGE_UPLOAD` (BE-CONT-08: JPEG, PNG, WebP, GIF, 10 MB),
 * which tier covers already mirror; the size is also what the Server Action
 * body limit is built from (`next.config.ts`). A file the server refuses
 * anyway still answers 413 / 415.
 */
export const PROFILE_IMAGE_TYPES = TIER_COVER_TYPES
export const MAX_PROFILE_IMAGE_BYTES = MAX_TIER_COVER_BYTES

/** Why a picked image is refused before it is sent. */
export function profileImageProblem(file: File): 'type' | 'size' | null {
  if (!PROFILE_IMAGE_TYPES.some((type) => type === file.type)) return 'type'
  if (file.size === 0 || file.size > MAX_PROFILE_IMAGE_BYTES) return 'size'
  return null
}

import { CREATOR_IMAGE_CAP } from '@/features/creator-page/schemas/creator-image'
import type { CreatorImage } from '@/features/creator-page/types/creator-page'

/** A file picked in the dialog, not uploaded yet, with its preview URL. */
export type StagedUpload = { file: File; preview: string }

/**
 * What the edit-profile dialog will change in one gallery on save
 * (FE-PAGE-08 Part B). As in the prototype (`CreatorProfileView` :177-178,
 * :334-335), the picked image is staged until save, so cancel discards it.
 *
 * - `upload`: at most one new file per gallery; a new pick replaces it.
 * - `pick`: the tile the creator selected — a gallery image's id, `'upload'`
 *   for the staged file, or `null` for no change (the server's current one).
 *   Never `null` while a file is staged: a staged file is selected unless
 *   another tile is.
 * - `deleted`: gallery images removed from the row, deleted on save.
 */
export type GalleryDraft = {
  upload: StagedUpload | null
  pick: number | 'upload' | null
  deleted: number[]
}

export const EMPTY_GALLERY_DRAFT: GalleryDraft = {
  upload: null,
  pick: null,
  deleted: [],
}

/** The gallery images still in the row. */
export function keptImages(draft: GalleryDraft, images: CreatorImage[]) {
  return images.filter((image) => !draft.deleted.includes(image.id))
}

/**
 * The pick, unless it names an image the gallery no longer holds (deleted
 * elsewhere, then re-read): that pick is void, and the staged file, if any,
 * is selected instead.
 */
function livePick(draft: GalleryDraft, images: CreatorImage[]) {
  if (
    typeof draft.pick === 'number' &&
    !images.some((image) => image.id === draft.pick)
  ) {
    return draft.upload ? 'upload' : null
  }
  return draft.pick
}

/** The selected tile: the pick, else the server's current image if kept. */
export function selectedTile(
  draft: GalleryDraft,
  images: CreatorImage[]
): number | 'upload' | null {
  const pick = livePick(draft, images)
  if (pick !== null) return pick
  return keptImages(draft, images).find((image) => image.isCurrent)?.id ?? null
}

/**
 * Whether another file may be staged: the kept images leave a place under
 * the cap (a staged file is replaced by the next one, so it does not count).
 */
export function canStageUpload(draft: GalleryDraft, images: CreatorImage[]) {
  return keptImages(draft, images).length < CREATOR_IMAGE_CAP
}

export function stageUpload(
  draft: GalleryDraft,
  upload: StagedUpload
): GalleryDraft {
  return { ...draft, upload, pick: 'upload' }
}

export function stagePick(
  draft: GalleryDraft,
  pick: number | 'upload'
): GalleryDraft {
  return { ...draft, pick }
}

/** Removes a tile from the row; the staged file is simply dropped. */
export function stageRemoval(
  draft: GalleryDraft,
  tile: number | 'upload'
): GalleryDraft {
  if (tile === 'upload') {
    return {
      ...draft,
      upload: null,
      pick: draft.pick === 'upload' ? null : draft.pick,
    }
  }
  return {
    ...draft,
    deleted: draft.deleted.includes(tile)
      ? draft.deleted
      : [...draft.deleted, tile],
    // The picked tile is gone: the staged file, if any, is selected again.
    pick: draft.pick === tile ? (draft.upload ? 'upload' : null) : draft.pick,
  }
}

/**
 * The requests a save sends, in order: deletions first (they free places
 * under the cap), then the upload (it becomes current), then the picked
 * image is made current when it is not already. `null` when nothing changes.
 */
export function galleryPlan(
  draft: GalleryDraft,
  images: CreatorImage[]
): { deletes: number[]; upload: File | null; current: number | null } | null {
  const currentId = images.find((image) => image.isCurrent)?.id ?? null
  const pick = livePick(draft, images)
  const current =
    typeof pick === 'number' && (draft.upload !== null || pick !== currentId)
      ? pick
      : null
  const deletes = draft.deleted.filter((id) =>
    images.some((image) => image.id === id)
  )
  const upload = draft.upload?.file ?? null
  if (deletes.length === 0 && upload === null && current === null) return null
  return { deletes, upload, current }
}

import { describe, expect, it } from 'vitest'

import type { CreatorImage } from '@/features/creator-page/types/creator-page'

import {
  EMPTY_GALLERY_DRAFT,
  canStageUpload,
  galleryPlan,
  keptImages,
  selectedTile,
  stagePick,
  stageRemoval,
  stageUpload,
} from './image-gallery-draft'

const image = (id: number, isCurrent = false): CreatorImage => ({
  id,
  kind: 'cover',
  url: `https://cdn.fellowa.test/cover/${id}.png`,
  isCurrent,
  createdAt: '2026-12-06T10:00:00.000Z',
})
const file = new File([new Uint8Array([1])], 'new.png', { type: 'image/png' })
const upload = { file, preview: 'blob:https://fellowa.test/new' }
// Newest first, as `GET /user/images` answers; 2 is current.
const gallery = [image(3), image(2, true), image(1)]

describe('image gallery draft (FE-PAGE-08 Part B)', () => {
  it('selects the server’s current image until the creator picks another', () => {
    expect(selectedTile(EMPTY_GALLERY_DRAFT, gallery)).toBe(2)
    expect(selectedTile(stagePick(EMPTY_GALLERY_DRAFT, 3), gallery)).toBe(3)
    expect(selectedTile(EMPTY_GALLERY_DRAFT, [image(1)])).toBeNull()
    expect(galleryPlan(EMPTY_GALLERY_DRAFT, gallery)).toBeNull()
  })

  it('selects a staged file and uploads it alone (it becomes current)', () => {
    const draft = stageUpload(EMPTY_GALLERY_DRAFT, upload)

    expect(selectedTile(draft, gallery)).toBe('upload')
    expect(galleryPlan(draft, gallery)).toEqual({
      deletes: [],
      upload: file,
      current: null,
    })
  })

  it('makes a picked image current, but not the one already current', () => {
    expect(galleryPlan(stagePick(EMPTY_GALLERY_DRAFT, 1), gallery)).toEqual({
      deletes: [],
      upload: null,
      current: 1,
    })
    expect(galleryPlan(stagePick(EMPTY_GALLERY_DRAFT, 2), gallery)).toBeNull()
  })

  it('uploads a staged file, then switches back to the picked image', () => {
    const draft = stagePick(stageUpload(EMPTY_GALLERY_DRAFT, upload), 2)

    expect(galleryPlan(draft, gallery)).toEqual({
      deletes: [],
      upload: file,
      current: 2,
    })
  })

  it('deletes first; deleting the current image leaves none selected', () => {
    const draft = stageRemoval(EMPTY_GALLERY_DRAFT, 2)

    expect(keptImages(draft, gallery).map((item) => item.id)).toEqual([3, 1])
    expect(selectedTile(draft, gallery)).toBeNull()
    expect(galleryPlan(draft, gallery)).toEqual({
      deletes: [2],
      upload: null,
      current: null,
    })
  })

  it('gives the selection back to the staged file when the picked tile goes', () => {
    const draft = stageRemoval(
      stagePick(stageUpload(EMPTY_GALLERY_DRAFT, upload), 3),
      3
    )

    expect(draft.pick).toBe('upload')
    expect(selectedTile(draft, gallery)).toBe('upload')
  })

  it('drops a staged file without a request', () => {
    const draft = stageRemoval(
      stageUpload(EMPTY_GALLERY_DRAFT, upload),
      'upload'
    )

    expect(draft).toEqual(EMPTY_GALLERY_DRAFT)
    expect(galleryPlan(draft, gallery)).toBeNull()
  })

  it('stops staging at 5 kept images, and frees a place on removal', () => {
    const full = [image(5), image(4), image(3, true), image(2), image(1)]

    expect(canStageUpload(EMPTY_GALLERY_DRAFT, gallery)).toBe(true)
    expect(canStageUpload(EMPTY_GALLERY_DRAFT, full)).toBe(false)
    expect(canStageUpload(stageRemoval(EMPTY_GALLERY_DRAFT, 1), full)).toBe(
      true
    )
    // A staged file is replaced by the next pick, so it takes no place.
    expect(
      canStageUpload(
        stageUpload(stageRemoval(EMPTY_GALLERY_DRAFT, 1), upload),
        full
      )
    ).toBe(true)
  })

  it('ignores a removal of an image no longer in the gallery', () => {
    expect(galleryPlan(stageRemoval(EMPTY_GALLERY_DRAFT, 9), gallery)).toBe(
      null
    )
  })

  it('voids a pick of an image deleted elsewhere', () => {
    const draft = stagePick(EMPTY_GALLERY_DRAFT, 9)

    expect(selectedTile(draft, gallery)).toBe(2)
    expect(galleryPlan(draft, gallery)).toBeNull()
    expect(
      selectedTile(
        stagePick(stageUpload(EMPTY_GALLERY_DRAFT, upload), 9),
        gallery
      )
    ).toBe('upload')
  })
})

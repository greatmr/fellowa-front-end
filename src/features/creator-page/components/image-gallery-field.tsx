'use client'

import { ImageIcon, XIcon } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { type ChangeEvent, type Ref, useId, useRef } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { PROFILE_IMAGE_TYPES } from '@/features/creator-page/lib/profile-image'
import { cn } from '@/lib/utils'

/** One tile of the row: a gallery image or the staged file. */
export type GalleryTile = {
  key: number | 'upload'
  url: string
}

/** The prototype's field label: 12.5px semibold (:2167). */
const FIELD_LABEL = 'text-label font-semibold text-foreground'

/**
 * One image gallery in the edit-profile dialog (FE-PAGE-08 Part B, BE-USER-12;
 * presentation `CreatorProfileView` :2164-2236 @ af4966f): the label with the
 * «upload» link at its end, then the row of tiles — four across, h-14, for
 * the cover; 48px squares for the avatar. The prototype's preset tiles are
 * the creator's own uploads (owner 2026-12-06): the selected one is framed
 * `brand-600`, the others dimmed to 75% until hovered. Each tile carries a
 * remove control (owner 2026-12-06: any image can be deleted; the prototype
 * has none). At the cap of 5 the upload link is unavailable. Nothing here is
 * sent: the dialog stages every change until save.
 */
export function ImageGalleryField({
  label,
  optionalLabel,
  uploadLabel,
  imageAlt,
  shape,
  tiles,
  selected,
  loading,
  canUpload,
  problem,
  pickRef,
  onPick,
  onSelect,
  onRemove,
}: {
  label: string
  /** The «(اختیاری)» note after the label. */
  optionalLabel: string
  uploadLabel: string
  imageAlt: string
  shape: 'cover' | 'avatar'
  /** Newest first: the staged file, then the gallery. */
  tiles: GalleryTile[]
  selected: number | 'upload' | null
  loading: boolean
  canUpload: boolean
  /** An error to show under the row (a refused file, a failed read). */
  problem: string | null
  pickRef: Ref<HTMLButtonElement>
  onPick: (event: ChangeEvent<HTMLInputElement>) => void
  onSelect: (tile: number | 'upload') => void
  onRemove: (tile: number | 'upload') => void
}) {
  const t = useTranslations('creatorPage.editProfile')
  const input = useRef<HTMLInputElement | null>(null)
  const headingId = useId()
  const tileSize = shape === 'cover' ? 'h-14 w-full' : 'size-12'
  const openPicker = () => {
    if (canUpload) input.current?.click()
  }

  return (
    <section aria-labelledby={headingId} className="grid gap-2.5 border-b pb-5">
      <div className="flex items-center justify-between gap-3">
        <h3 id={headingId} className={FIELD_LABEL}>
          {label}{' '}
          <span className="font-normal text-muted-foreground">
            {optionalLabel}
          </span>
        </h3>
        <input
          ref={input}
          type="file"
          accept={PROFILE_IMAGE_TYPES.join(',')}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={onPick}
        />
        {/* `aria-disabled`, not `disabled`: it stays focusable, so the
            dialog can still open on this section at the cap. */}
        <button
          ref={pickRef}
          type="button"
          aria-describedby={headingId}
          aria-disabled={!canUpload}
          onClick={openPicker}
          className="cursor-pointer rounded-sm text-label font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-ring aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:no-underline"
        >
          {uploadLabel}
        </button>
      </div>
      <div
        className={
          shape === 'cover'
            ? 'grid grid-cols-4 gap-2'
            : 'flex flex-wrap items-center gap-2.5'
        }
        aria-busy={loading}
      >
        {tiles.map((tile, index) => (
          <div key={tile.key} className="relative">
            <button
              type="button"
              aria-pressed={selected === tile.key}
              // Each tile is named by its place in the row, so the tiles
              // (and their remove controls) can be told apart.
              aria-label={t('tile', { alt: imageAlt, index: index + 1 })}
              aria-describedby={headingId}
              onClick={() => onSelect(tile.key)}
              className={cn(
                tileSize,
                'block cursor-pointer overflow-hidden rounded-md border-2 transition-all focus-visible:outline-2 focus-visible:outline-ring',
                selected === tile.key
                  ? 'border-brand-600'
                  : 'border-transparent opacity-75 hover:opacity-100'
              )}
            >
              <Image
                src={tile.url}
                alt=""
                width={shape === 'cover' ? 240 : 96}
                height={shape === 'cover' ? 112 : 96}
                unoptimized
                className="size-full object-cover"
              />
            </button>
            <button
              type="button"
              onClick={() => onRemove(tile.key)}
              aria-label={t('removeTile', { index: index + 1 })}
              aria-describedby={headingId}
              title={t('removeTile', { index: index + 1 })}
              className="absolute end-1 top-1 flex size-5 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition-colors after:absolute after:-inset-0.5 hover:bg-destructive focus-visible:outline-2 focus-visible:outline-ring"
            >
              <XIcon aria-hidden className="size-3" />
            </button>
          </div>
        ))}
        {loading ? (
          <Skeleton className={cn(tileSize, 'rounded-md')} />
        ) : tiles.length === 0 ? (
          // No image yet: the row is never empty (the prototype's presets
          // always fill it), so an empty tile opens the picker.
          <button
            type="button"
            aria-label={uploadLabel}
            aria-describedby={headingId}
            aria-disabled={!canUpload}
            onClick={openPicker}
            className={cn(
              tileSize,
              'flex cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-input text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring'
            )}
          >
            <ImageIcon aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      {problem ? (
        <p role="alert" className="text-label text-destructive">
          {problem}
        </p>
      ) : null}
    </section>
  )
}

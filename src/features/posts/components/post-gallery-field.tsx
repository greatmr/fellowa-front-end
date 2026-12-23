'use client'

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import Image from 'next/image'
import {
  ArrowDown,
  ArrowUp,
  ImageIcon,
  Loader2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  useUploadPostImageMutation,
  useUploadPostMediaMutation,
} from '@/features/posts/api/post-hooks'
import {
  MediaUploadCancelledError,
  type MediaUploadProgress,
} from '@/features/posts/lib/media-upload'
import {
  MAX_MEDIA_UPLOAD_BYTES,
  MEDIA_TYPES_BY_KIND,
} from '@/features/posts/lib/media-upload-limits'
import type { DraftGalleryItem } from '@/features/posts/lib/post-draft'
import { sharedUploadLine } from '@/features/posts/lib/post-errors'
import {
  MAX_POST_IMAGE_BYTES,
  POST_IMAGE_TYPES,
  fileProblem,
} from '@/features/posts/lib/upload-limits'
import {
  MAX_GALLERY_ITEMS,
  MAX_MEDIA_CAPTION,
} from '@/features/posts/schemas/post'
import { uploadProblem, type UploadProblem } from '@/lib/api/upload-problem'
import { cn } from '@/lib/utils'

type Problem =
  Exclude<UploadProblem, 'noPage' | 'sessionExpired'> | 'cancelled' | 'max'

type Props = {
  viewerId: number
  items: DraftGalleryItem[]
  /** Applied to the latest list, as an upload can outlast an edit. */
  onUpdate: (update: (items: DraftGalleryItem[]) => DraftGalleryItem[]) => void
  onNoPage: () => void
  onSessionExpired: () => void
}

/**
 * The gallery block (FE-POST-10, BE-CONT-19; presentation `ComposerView.tsx`
 * «تصویر و ویدیو» builder @ a20b536): images and videos in one list, in the
 * order they are shown, each with a caption, move up and down, remove and, for
 * a video, a thumbnail. Files upload when picked and join the post when it is
 * saved; a save sends the whole list, so removing an item only drops it here.
 * Not ported: the sample quick-add buttons (owner, 2026-12-23).
 */
export function PostGalleryField({
  viewerId,
  items,
  onUpdate,
  onNoPage,
  onSessionExpired,
}: Props) {
  const t = useTranslations('posts.composer.gallery')
  const tImages = useTranslations('posts.composer.images')
  const tMedia = useTranslations('posts.composer.media')
  const tUpload = useTranslations('posts.composer.uploadErrors')
  const format = useFormatter()
  const imageInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const coverInput = useRef<HTMLInputElement>(null)
  const coverTarget = useRef<number | null>(null)
  const cancelled = useRef(false)
  const uploadImage = useUploadPostImageMutation(viewerId)
  const uploadMedia = useUploadPostMediaMutation(viewerId)
  const [imageBusy, setImageBusy] = useState(false)
  const [progress, setProgress] = useState<MediaUploadProgress | null>(null)
  const [coverBusyId, setCoverBusyId] = useState<number | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)

  // Leaving the composer stops a video upload after the chunk in flight.
  useEffect(() => {
    cancelled.current = false
    return () => {
      cancelled.current = true
    }
  }, [])

  const full = items.length >= MAX_GALLERY_ITEMS
  const uploading = imageBusy || progress !== null

  function failed(error: unknown) {
    if (error instanceof MediaUploadCancelledError) {
      setProblem('cancelled')
      return
    }
    const found = uploadProblem(error as Parameters<typeof uploadProblem>[0])
    if (found === 'noPage') onNoPage()
    else if (found === 'sessionExpired') onSessionExpired()
    else setProblem(found)
  }

  function problemLine(found: Problem): string {
    if (found === 'max') return t('maxItems', { count: MAX_GALLERY_ITEMS })
    if (found === 'cancelled') return tMedia('cancelled')
    if (found === 'size') return t('sizeError')
    if (found === 'type') return t('typeError')
    if (found === 'unavailable') return tMedia('unavailable')
    const shared = sharedUploadLine(found)
    return shared ? tUpload(shared) : tMedia('uploadError')
  }

  async function addImage(file: File) {
    if (full) return setProblem('max')
    const refused = fileProblem(file, POST_IMAGE_TYPES, MAX_POST_IMAGE_BYTES)
    setProblem(refused)
    if (refused) return
    setImageBusy(true)
    try {
      const image = await uploadImage.mutateAsync(file)
      onUpdate((current) => [
        ...current,
        {
          id: image.id,
          kind: 'image',
          url: image.url,
          name: file.name,
          caption: '',
          coverUrl: null,
          attached: false,
        },
      ])
    } catch (error) {
      failed(error)
    } finally {
      setImageBusy(false)
    }
  }

  async function addVideo(file: File) {
    if (full) return setProblem('max')
    const refused = fileProblem(
      file,
      MEDIA_TYPES_BY_KIND.video,
      MAX_MEDIA_UPLOAD_BYTES
    )
    setProblem(refused)
    if (refused) return
    cancelled.current = false
    setProgress({ phase: 'uploading', sent: 0, total: file.size })
    try {
      const media = await uploadMedia.mutateAsync({
        file,
        kind: 'video',
        onProgress: setProgress,
        isCancelled: () => cancelled.current,
      })
      onUpdate((current) => [
        ...current,
        {
          id: media.id,
          kind: 'video',
          url: null,
          name: media.name ?? file.name,
          caption: '',
          coverUrl: null,
          attached: false,
        },
      ])
    } catch (error) {
      failed(error)
    } finally {
      setProgress(null)
    }
  }

  async function setCover(itemId: number, file: File) {
    const refused = fileProblem(file, POST_IMAGE_TYPES, MAX_POST_IMAGE_BYTES)
    setProblem(refused)
    if (refused) return
    setCoverBusyId(itemId)
    try {
      const image = await uploadImage.mutateAsync(file)
      onUpdate((current) =>
        current.map((item) =>
          item.id === itemId
            ? { ...item, coverId: image.id, pickedCoverUrl: image.url }
            : item
        )
      )
    } catch (error) {
      failed(error)
    } finally {
      setCoverBusyId(null)
    }
  }

  function picked(
    event: ChangeEvent<HTMLInputElement>,
    handle: (file: File) => void
  ) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) handle(file)
  }

  function move(index: number, by: -1 | 1) {
    onUpdate((current) => {
      const next = [...current]
      const target = index + by
      if (target < 0 || target >= next.length) return current
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function patch(id: number, changes: Partial<DraftGalleryItem>) {
    onUpdate((current) =>
      current.map((item) => (item.id === id ? { ...item, ...changes } : item))
    )
  }

  const images = items.filter((item) => item.kind === 'image').length
  const videos = items.length - images
  const summary = [
    images > 0 ? t('imageCount', { count: images }) : null,
    videos > 0 ? t('videoCount', { count: videos }) : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const ratio =
    progress && progress.total > 0 ? progress.sent / progress.total : 0

  return (
    <div className="grid gap-4">
      <input
        ref={imageInput}
        type="file"
        accept={POST_IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="post-gallery-image-input"
        onChange={(event) => picked(event, (file) => void addImage(file))}
      />
      <input
        ref={videoInput}
        type="file"
        accept={MEDIA_TYPES_BY_KIND.video.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="post-gallery-video-input"
        onChange={(event) => picked(event, (file) => void addVideo(file))}
      />
      <input
        ref={coverInput}
        type="file"
        accept={POST_IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="post-gallery-cover-input"
        onChange={(event) =>
          picked(event, (file) => {
            const target = coverTarget.current
            if (target !== null) void setCover(target, file)
          })
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="dark"
          size="sm"
          disabled={uploading}
          onClick={() => imageInput.current?.click()}
        >
          {imageBusy ? (
            <Loader2
              aria-hidden
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <ImageIcon aria-hidden />
          )}
          {imageBusy ? tImages('uploading') : t('uploadImage')}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => videoInput.current?.click()}
        >
          <Video aria-hidden />
          {t('uploadVideo')}
        </Button>
      </div>

      {progress ? (
        <div className="grid gap-2 rounded-md border p-3">
          <div className="flex items-center justify-between gap-3 text-label font-medium text-muted-foreground">
            <span role="status">
              {progress.phase === 'finalizing'
                ? tMedia('finalizing')
                : tMedia('video.uploading')}
            </span>
            <span>{format.number(ratio, { style: 'percent' })}</span>
          </div>
          <div
            role="progressbar"
            aria-label={tMedia('video.uploading')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(ratio * 100)}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
              style={{ width: `${ratio * 100}%` }}
            />
          </div>
          {progress.phase === 'uploading' ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-self-start"
              onClick={() => {
                cancelled.current = true
              }}
            >
              {tMedia('cancel')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed bg-muted/40 px-4 py-8 text-center">
          <span className="flex size-11 items-center justify-center rounded-md border bg-card text-muted-foreground">
            <Upload aria-hidden className="size-5" />
          </span>
          <p className="mt-3 text-body-sm font-semibold text-foreground">
            {t('emptyTitle')}
          </p>
          <p className="mt-1 text-label text-muted-foreground">
            {t('emptyHint')}
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="flex items-center justify-between text-label text-muted-foreground">
            <span className="font-semibold text-foreground">
              {t('itemsTitle', { summary })}
            </span>
            <span>{t('orderHint')}</span>
          </div>
          {items.map((item, index) => {
            const isVideo = item.kind === 'video'
            const preview = isVideo
              ? (item.pickedCoverUrl ?? item.coverUrl)
              : item.url
            return (
              <div
                key={item.id}
                className="rounded-md border bg-muted/40 p-3.5"
              >
                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
                  <div className="relative aspect-16/10 w-full shrink-0 overflow-hidden rounded-md border bg-foreground sm:w-44">
                    {preview ? (
                      // The bucket host is not in `images.remotePatterns`.
                      <Image
                        src={preview}
                        alt={item.caption || item.name || t('previewAlt')}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-background/60">
                        {isVideo ? (
                          <Video aria-hidden className="size-6" />
                        ) : (
                          <ImageIcon aria-hidden className="size-6" />
                        )}
                      </span>
                    )}
                    <span className="absolute start-1.5 top-1.5 inline-flex items-center gap-1 rounded-sm bg-black/75 px-2 py-0.5 text-caption font-semibold text-white">
                      {isVideo ? (
                        <Video aria-hidden className="size-3" />
                      ) : (
                        <ImageIcon aria-hidden className="size-3" />
                      )}
                      {isVideo ? t('videoBadge') : t('imageBadge')}
                    </span>
                  </div>

                  <div className="grid min-w-0 flex-1 gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        dir="ltr"
                        className="truncate text-label font-semibold text-foreground"
                      >
                        {item.name ??
                          (isVideo ? t('unnamedVideo') : t('unnamedImage'))}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={index === 0}
                          title={t('moveUp')}
                          aria-label={t('moveUp')}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={index === items.length - 1}
                          title={t('moveDown')}
                          aria-label={t('moveDown')}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title={t('remove')}
                          aria-label={t('remove')}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() =>
                            onUpdate((current) =>
                              current.filter((other) => other.id !== item.id)
                            )
                          }
                        >
                          <X aria-hidden />
                        </Button>
                      </div>
                    </div>

                    <Input
                      value={item.caption}
                      maxLength={MAX_MEDIA_CAPTION}
                      placeholder={t('captionPlaceholder')}
                      aria-label={t('captionLabel', { index: index + 1 })}
                      onChange={(event) =>
                        patch(item.id, { caption: event.target.value })
                      }
                    />

                    {isVideo ? (
                      <div
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-2.5'
                        )}
                      >
                        <span className="text-label font-semibold text-foreground">
                          {t('thumbnail')}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={coverBusyId !== null}
                          onClick={() => {
                            coverTarget.current = item.id
                            coverInput.current?.click()
                          }}
                        >
                          {coverBusyId === item.id ? (
                            <Loader2
                              aria-hidden
                              className="animate-spin motion-reduce:animate-none"
                            />
                          ) : (
                            <Upload aria-hidden />
                          )}
                          {t('uploadThumbnail')}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {problem ? (
        <p role="alert" className="text-label text-destructive">
          {problemLine(problem)}
        </p>
      ) : null}
    </div>
  )
}

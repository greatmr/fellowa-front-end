'use client'

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from 'react'
import Image from 'next/image'
import { Headphones, Loader2, Upload, Video, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { PostMediaPlayer } from '@/components/common/post-media-player'
import { Button } from '@/components/ui/button'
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
import type { MediaPickerHandle } from '@/features/posts/lib/media-picker'
import { sharedUploadLine } from '@/features/posts/lib/post-errors'
import type { DraftUpload } from '@/features/posts/lib/post-draft'
import {
  MAX_POST_IMAGE_BYTES,
  POST_IMAGE_TYPES,
  fileProblem,
} from '@/features/posts/lib/upload-limits'
import type { MediaUploadKind } from '@/features/posts/types/post'
import { uploadProblem, type UploadProblem } from '@/lib/api/upload-problem'

type Problem =
  Exclude<UploadProblem, 'noPage' | 'sessionExpired'> | 'cancelled' | null

type Props = {
  viewerId: number
  kind: MediaUploadKind
  upload: DraftUpload | null
  onUploaded: (upload: DraftUpload | null) => void
  onNoPage: () => void
  onSessionExpired: () => void
  /** The composer's "upload the file first" check, on publish. */
  showRequired: boolean
  /** Lets the composer hand over a file picked from its chooser button. */
  ref?: Ref<MediaPickerHandle>
}

const icons = { video: Video, audio: Headphones } as const

/**
 * The video or audio block (`ComposerView.tsx:300-380`: a progress bar with a
 * percentage that turns into an "attached" chip). The file goes through the
 * API's Arvan upload when picked (`upload/init` → chunks → `finalize-*`) and
 * joins the post when it is saved (`videoId` / `audioId`). A saved file is
 * shown, not replaced: the route attaches and never removes, and no route
 * deletes a video or audio (api.md), so a second upload would add a second
 * file to the post. A file with a `playbackUrl` (object storage, BE-CONT-16)
 * gets a player under its chip, as a preview.
 */
export function PostMediaField({
  viewerId,
  kind,
  upload,
  onUploaded,
  onNoPage,
  onSessionExpired,
  showRequired,
  ref,
}: Props) {
  const t = useTranslations(`posts.composer.media.${kind}`)
  const tMedia = useTranslations('posts.composer.media')
  const tUpload = useTranslations('posts.composer.uploadErrors')
  const format = useFormatter()
  const input = useRef<HTMLInputElement>(null)
  const cancelled = useRef(false)
  const mutation = useUploadPostMediaMutation(viewerId)
  const coverInput = useRef<HTMLInputElement>(null)
  const coverUpload = useUploadPostImageMutation(viewerId)
  const [coverBusy, setCoverBusy] = useState(false)
  const tCover = useTranslations('posts.composer.media.audio.cover')
  const [progress, setProgress] = useState<MediaUploadProgress | null>(null)
  const [problem, setProblem] = useState<Problem>(null)
  // Cancel takes effect after the chunk in flight, which can take minutes.
  const [cancelling, setCancelling] = useState(false)
  const types = MEDIA_TYPES_BY_KIND[kind]
  const Icon = icons[kind]

  // Leaving the composer stops the upload after the chunk in flight.
  useEffect(() => {
    cancelled.current = false
    return () => {
      cancelled.current = true
    }
  }, [])

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) start(file)
  }

  function start(file: File) {
    // One file per block: a saved or uploaded file is shown, not replaced.
    if (upload || progress || mutation.isPending) return
    const refused = fileProblem(file, types, MAX_MEDIA_UPLOAD_BYTES)
    setProblem(refused)
    if (refused) return
    cancelled.current = false
    setCancelling(false)
    setProgress({ phase: 'uploading', sent: 0, total: file.size })
    mutation.mutate(
      {
        file,
        kind,
        onProgress: setProgress,
        isCancelled: () => cancelled.current,
      },
      {
        onSuccess: (media) => {
          setProgress(null)
          onUploaded({ ...media, attached: false })
        },
        onError: (error) => {
          setProgress(null)
          if (error instanceof MediaUploadCancelledError) {
            setProblem('cancelled')
            return
          }
          // Only a 503 `INTEGRATION_NOT_CONFIGURED` (no Arvan key) reads as
          // "not available"; every other failure keeps its own line.
          const problem = uploadProblem(error)
          if (problem === 'noPage') onNoPage()
          else if (problem === 'sessionExpired') onSessionExpired()
          else setProblem(problem)
        },
        onSettled: () => setCancelling(false),
      }
    )
  }

  /**
   * An audio's cover (FE-POST-10, BE-CONT-19): an image upload whose id the
   * save sends as `coverId`; the picture itself is shown from the first
   * response. Only audio has one: a video's thumbnails live in the gallery.
   */
  async function pickCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !upload || coverBusy) return
    const refused = fileProblem(file, POST_IMAGE_TYPES, MAX_POST_IMAGE_BYTES)
    setProblem(refused)
    if (refused) return
    setCoverBusy(true)
    try {
      const image = await coverUpload.mutateAsync(file)
      onUploaded({ ...upload, coverId: image.id, pickedCoverUrl: image.url })
    } catch (error) {
      const found = uploadProblem(error as Parameters<typeof uploadProblem>[0])
      if (found === 'noPage') onNoPage()
      else if (found === 'sessionExpired') onSessionExpired()
      else setProblem(found)
    } finally {
      setCoverBusy(false)
    }
  }

  function problemLine(problem: Exclude<Problem, null>): string {
    if (problem === 'type') return t('typeError')
    if (problem === 'size') return t('sizeError')
    if (problem === 'unavailable') return tMedia('unavailable')
    if (problem === 'cancelled') return tMedia('cancelled')
    const shared = sharedUploadLine(problem)
    return shared ? tUpload(shared) : tMedia('uploadError')
  }

  // Set in the pick itself, so the progress shows in the same render as the
  // pick rather than once the mutation observer reports `isPending`.
  const active = progress
  const uploading = active !== null
  const ratio = active && active.total > 0 ? active.sent / active.total : 0

  useImperativeHandle(ref, () => ({ kind, start }))

  const coverUrl = upload?.pickedCoverUrl ?? upload?.coverUrl ?? null
  const fileInput = (
    <input
      ref={input}
      type="file"
      accept={types.join(',')}
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      data-testid={`post-${kind}-input`}
      onChange={choose}
    />
  )
  const fileRow = upload ? (
    <div className="flex items-center gap-3 rounded-md border bg-card p-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          dir="auto"
          className="truncate text-label font-medium text-foreground"
        >
          {upload.name ?? t('unnamed')}
        </p>
        <p className="text-caption text-muted-foreground">
          {upload.attached ? tMedia('savedNote') : tMedia('pendingNote')}
        </p>
      </div>
      {/* A saved file too: a new upload replaces it on save (BE-CONT-21). */}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t('remove')}
        title={t('remove')}
        onClick={() => onUploaded(null)}
      >
        <X aria-hidden />
      </Button>
    </div>
  ) : null
  const progressBlock = active ? (
    <div className="grid gap-2 rounded-md border bg-card p-3">
      <div className="flex items-center justify-between gap-3 text-label font-medium text-muted-foreground">
        <span role="status">
          {active.phase === 'finalizing'
            ? tMedia('finalizing')
            : cancelling
              ? tMedia('cancelling')
              : t('uploading')}
        </span>
        <span>{format.number(ratio, { style: 'percent' })}</span>
      </div>
      <div
        role="progressbar"
        aria-label={t('uploading')}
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
      {active.phase === 'uploading' ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-self-start"
          disabled={cancelling}
          onClick={() => {
            cancelled.current = true
            setCancelling(true)
          }}
        >
          {tMedia('cancel')}
        </Button>
      ) : null}
    </div>
  ) : null

  return (
    <section aria-label={t('title')} className="grid gap-4">
      {/* Object storage answers with a URL at once (BE-CONT-16); an Arvan
          file has none and keeps the name only. */}
      {upload?.playbackUrl ? (
        <PostMediaPlayer
          kind={kind}
          src={upload.playbackUrl}
          title={upload.name ?? t('unnamed')}
        />
      ) : null}

      {kind === 'audio' ? (
        // `ComposerView.tsx:1488-1576` @ a20b536: the thumbnail card and the
        // file card side by side. The cover needs the audio first: the save
        // sends both together.
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-2 rounded-md border bg-muted/50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label font-bold text-foreground">
                {tCover('title')}
              </span>
              <input
                ref={coverInput}
                type="file"
                accept={POST_IMAGE_TYPES.join(',')}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                data-testid="post-audio-cover-input"
                onChange={(event) => void pickCover(event)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5"
                disabled={!upload || coverBusy}
                onClick={() => coverInput.current?.click()}
              >
                {coverBusy ? (
                  <Loader2
                    aria-hidden
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : (
                  <Upload aria-hidden />
                )}
                {tCover('upload')}
              </Button>
            </div>
            <span className="relative mt-1 flex size-12 items-center justify-center overflow-hidden rounded-sm border bg-card text-muted-foreground">
              {coverUrl ? (
                <Image
                  src={coverUrl}
                  alt={tCover('alt')}
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <Headphones aria-hidden className="size-5" />
              )}
            </span>
          </div>
          <div className="grid content-start gap-3 rounded-md border bg-muted/50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label font-bold text-foreground">
                {t('fileTitle')}
              </span>
              {!upload && !uploading ? (
                <>
                  {fileInput}
                  <Button
                    type="button"
                    variant="dark"
                    size="sm"
                    className="h-8 px-2.5"
                    onClick={() => input.current?.click()}
                  >
                    <Icon aria-hidden />
                    {t('add')}
                  </Button>
                </>
              ) : null}
            </div>
            {fileRow}
            {progressBlock}
          </div>
        </div>
      ) : (
        <>
          {fileRow}
          {progressBlock}
          {!upload && !uploading ? (
            <>
              {fileInput}
              <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                onClick={() => input.current?.click()}
              >
                <Icon aria-hidden />
                {t('add')}
              </Button>
            </>
          ) : null}
        </>
      )}

      {problem ? (
        <p role="alert" className="text-label text-destructive">
          {problemLine(problem)}
        </p>
      ) : showRequired && !upload ? (
        <p role="alert" className="text-label text-destructive">
          {t('required')}
        </p>
      ) : null}
    </section>
  )
}

'use client'

import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react'
import dynamic from 'next/dynamic'
import { useIsMutating } from '@tanstack/react-query'
import {
  AlignRight,
  ArrowRight,
  BarChart2,
  Eye,
  Headphones,
  ImageIcon,
  Paperclip,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { PostAuthor } from '@/features/creator-page/components/creator-post-card'
import {
  postKeys,
  useCollectionsQuery,
  useSavePostMutation,
  useSetPostCollectionsMutation,
} from '@/features/posts/api/post-hooks'
import { PostAccessPanel } from '@/features/posts/components/post-access-panel'
import { PostAttachments } from '@/features/posts/components/post-attachments'
import { PostCollectionsField } from '@/features/posts/components/post-collections-field'
import { PostGalleryField } from '@/features/posts/components/post-gallery-field'
import { PostMediaField } from '@/features/posts/components/post-media-field'
import { PostPollField } from '@/features/posts/components/post-poll-field'
import { PostsAliasNotice } from '@/features/posts/components/posts-alias-notice'
import { useAttachmentQueue } from '@/features/posts/hooks/use-attachment-queue'
import type { MediaPickerHandle } from '@/features/posts/lib/media-picker'
import { MEDIA_TYPES_BY_KIND } from '@/features/posts/lib/media-upload-limits'
import {
  draftFromPost,
  draftProblems,
  emptyPoll,
  emptyPostDraft,
  galleryFromPost,
  savedUpload,
  saveInputFromDraft,
  accessOf,
  type PostDraft,
  type PostMediaKind,
  type SaveIntent,
} from '@/features/posts/lib/post-draft'
import { NO_PAGE, postErrorKey } from '@/features/posts/lib/post-errors'
import { MAX_POST_TITLE } from '@/features/posts/schemas/post'
import type { OwnerPost } from '@/features/posts/types/post'
import { Link, useRouter } from '@/i18n/navigation'
import { ApiError } from '@/lib/api/errors'
import { publicPageTitle } from '@/lib/page-name'
import { cn } from '@/lib/utils'

/** The page's public name and avatar, for the preview's byline. */
export type ComposerByline = {
  pageName: string | null
  alias: string | null
  avatarUrl: string | null
}

type Props = {
  viewerId: number
  /** The post being edited, kept fresh by its query; `null` creates one. */
  saved: OwnerPost | null
  byline: ComposerByline
}

/**
 * The rich editor (Tiptap) only on the composer, and only in the browser: its
 * code stays out of every other route's bundle, and nothing of it renders on
 * the server (FE-POST-03).
 */
const PostBodyEditor = dynamic(
  () =>
    import('@/features/posts/components/post-body-editor').then(
      (mod) => mod.PostBodyEditor
    ),
  {
    ssr: false,
    loading: () => (
      <div aria-hidden className="grid gap-2">
        <div className="h-11 border-y" />
        <div className="min-h-40" />
      </div>
    ),
  }
)

/** Only in the browser, with the editor's schema it serialises through. */
const PostPreviewDialog = dynamic(
  () =>
    import('@/features/posts/components/post-preview-dialog').then(
      (mod) => mod.PostPreviewDialog
    ),
  { ssr: false }
)

// The design's tabs and order (`ComposerView.tsx:884-900` @ a20b536): plain
// text first (no block), then the blocks. The poll tab is hidden as in the
// design (`FEATURES.composerPoll`); a saved poll still opens on it.
const mediaChoices = [
  { kind: 'none', Icon: AlignRight },
  { kind: 'gallery', Icon: ImageIcon },
  { kind: 'audio', Icon: Headphones },
  { kind: 'poll', Icon: BarChart2 },
  { kind: 'attachment', Icon: Paperclip },
] as const

/** Words in the body, counted on its text (the design's «n کلمه»). */
function wordCount(html: string): number {
  if (!html.trim()) return 0
  // Parsed into an inert document: nothing in it loads or runs.
  const text =
    new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  return text.split(/\s+/).filter(Boolean).length
}

// Only the audio block opens the native picker from its chooser; the gallery
// has its own two upload buttons.
const pickerTypes: Record<'audio', readonly string[]> = {
  audio: MEDIA_TYPES_BY_KIND.audio,
}
const fileKinds = Object.keys(pickerTypes) as (keyof typeof pickerTypes)[]

/**
 * The composer (presentation `ComposerView` @ d843c3b): title, rich-text body
 * with its toolbar and the paywall divider (FE-POST-03, saved as `html`), one
 * media block (images, a video, an audio or a poll: FQ-30, one media type per
 * post, FE-POST-02), attachments (a new post's wait for its first save:
 * FE-POST-05), access, collections (FE-POST-04, sent after the post saves),
 * and publish or save as draft (no date: Q-18). Not ported (FQ-31, FQ-30):
 * the single-post purchase switch, the "upload error" demo button, and the
 * "saved automatically" line (nothing autosaves).
 */
export function PostComposer({ viewerId, saved, byline }: Props) {
  const t = useTranslations('posts.composer')
  const tPage = useTranslations('creatorPage')
  const tErrors = useTranslations('posts.errors')
  const router = useRouter()
  const ids = useId()
  const save = useSavePostMutation(viewerId)
  const setCollections = useSetPostCollectionsMutation(viewerId)
  // The same key as the picker's: one read, shared.
  const collections = useCollectionsQuery(viewerId)
  // A save waits for image uploads and deletes, or it would send an id that
  // is not there yet or is going away.
  const imagesBusy =
    useIsMutating({ mutationKey: postKeys.mutation('image', viewerId) }) +
      useIsMutating({
        mutationKey: postKeys.mutation('deleteImage', viewerId),
      }) +
      useIsMutating({ mutationKey: postKeys.mutation('media', viewerId) }) >
    0
  const [draft, setDraftState] = useState<PostDraft>(() =>
    saved ? draftFromPost(saved) : emptyPostDraft()
  )
  // What the editor starts from; it owns the body after that.
  const [initialBody] = useState(() => ({
    before: draft.before,
    after: draft.after,
  }))
  // The collections ticked here; sent once the post itself has saved.
  const [collectionIds, setCollectionIds] = useState<number[]>(
    () => saved?.collectionIds ?? []
  )
  const [syncing, setSyncing] = useState(false)
  const [checkedFor, setCheckedFor] = useState<SaveIntent | null>(null)
  const [serverTierError, setServerTierError] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [noPage, setNoPage] = useState(false)
  const [pendingIntent, setPendingIntent] = useState<SaveIntent | null>(null)
  // Set once a save navigates away: the route change waits for the server,
  // and a second click meanwhile would create a second post.
  const [leaving, setLeaving] = useState(false)
  // A new post's first save worked and its queued attachments are being
  // sent, or some failed: it has an id now, and a second save would create a
  // second post, so saving stays off until the composer moves on.
  const [created, setCreated] = useState<{
    id: number
    intent: SaveIntent
  } | null>(null)
  const movedOn = useRef(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [teaserOpen, setTeaserOpen] = useState(
    () => (saved?.textPreview ?? '').trim() !== ''
  )
  const [createdAt] = useState(
    () => saved?.publishedAt ?? saved?.createdAt ?? new Date().toISOString()
  )
  const words = useMemo(
    () => wordCount(draft.before + (draft.after ?? '')),
    [draft.before, draft.after]
  )
  const pageTitle = publicPageTitle(byline)
  const authorName = pageTitle?.name ?? tPage('unnamed')
  const author: PostAuthor = {
    name: authorName,
    initial: pageTitle?.initial ?? authorName.slice(0, 1),
    avatarUrl: byline.avatarUrl,
  }
  // The chooser opens the native picker inside its own click (as the design
  // does), so these inputs stay mounted when the chooser gives way to the
  // block; the picked file goes to the block through its handle.
  const pickers = useRef<Partial<Record<'audio', HTMLInputElement>>>({})
  const mediaBlock = useRef<MediaPickerHandle>(null)
  const attachments = useAttachmentQueue(viewerId, {
    keepSent: saved === null,
    onSessionExpired: sessionExpired,
  })

  const problems = checkedFor ? draftProblems(draft, checkedFor) : []
  const isPublished = Boolean(saved?.publishedAt)
  // A saved text post can still take a media block through its route's PUT;
  // a poll cannot (`PUT /content/poll/:id` needs the poll to exist).
  // The draft too: after a draft save attaches media, `saved` changes only
  // once its refetch succeeds, and a saved file must not be dropped here.
  const canChooseMedia =
    (saved === null || saved.type === 'text') &&
    !draft.upload?.attached &&
    !draft.gallery.some((item) => item.attached)
  // A poll only on a new post (FQ-30); the design hides the tab altogether
  // (`FEATURES.composerPoll`), the saved poll still opens on it.
  const choices = mediaChoices.filter(
    (choice) => choice.kind !== 'poll' || draft.media === 'poll'
  )
  const showAttachments =
    draft.media === 'attachment' ||
    (saved?.attachments.length ?? 0) > 0 ||
    attachments.items.length > 0
  const pending = save.isPending
  const busy = pending || syncing || imagesBusy || leaving || created !== null

  function setDraft(patch: Partial<PostDraft>) {
    setDraftState((current) => ({ ...current, ...patch }))
    setFormError(null)
    if (patch.access !== undefined || patch.tiers !== undefined) {
      setServerTierError(false)
    }
  }

  function chooseMedia(media: PostMediaKind | null) {
    // Leaving a block drops what it held and was not saved (FQ-30).
    setDraft({ media, gallery: [], upload: null, poll: emptyPoll() })
    setCheckedFor(null)
  }

  function pickMedia(media: PostMediaKind) {
    chooseMedia(media)
    // Synchronously, while the click still counts as a user gesture.
    if (media === 'audio') pickers.current.audio?.click()
  }

  function picked(kind: 'audio', event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    // Only the block the picker was opened for takes the file; one that
    // changed while the dialog was open drops it (desktop dialogs are modal).
    const block = mediaBlock.current
    if (file && block?.kind === kind) block.start(file)
  }

  function sessionExpired() {
    toast.error(tErrors('sessionExpired'))
  }

  function failed(error: ApiError) {
    if (error.code === NO_PAGE) setNoPage(true)
    else if (error.code === 'CONTENT_TIER_REQUIRED' && draft.access === 'tiers')
      setServerTierError(true)
    else if (error.status === 401) sessionExpired()
    else setFormError(tErrors(postErrorKey(error)))
  }

  function submit(intent: SaveIntent) {
    if (busy) return
    setCheckedFor(intent)
    if (draftProblems(draft, intent).length > 0) return
    setFormError(null)
    setServerTierError(false)
    setNoPage(false)
    setPendingIntent(intent)
    save.mutate(saveInputFromDraft(draft, intent, saved), {
      onSuccess: (post) => {
        const wanted = collectionsToSend(post)
        if (wanted === null) {
          afterSave(post, intent)
          return
        }
        setSyncing(true)
        void syncCollections(post.id, wanted).then((sessionEnded) => {
          setSyncing(false)
          // The post is saved; with the session gone, say only that.
          if (!sessionEnded) afterSave(post, intent)
        })
      },
      onError: failed,
      onSettled: () => setPendingIntent(null),
    })
  }

  /**
   * The collections to send, or `null` when the server holds them already.
   * Only collections that still exist: one deleted meanwhile cannot be
   * unticked in the picker, and would make every save answer 404.
   */
  function collectionsToSend(post: OwnerPost): number[] | null {
    const known = collections.data
      ? new Set(collections.data.map((collection) => collection.id))
      : null
    const wanted = [...new Set(collectionIds)].filter(
      (id) => known === null || known.has(id)
    )
    const held = new Set(post.collectionIds)
    return wanted.length === held.size && wanted.every((id) => held.has(id))
      ? null
      : wanted
  }

  /**
   * The post saved: send its collections (`PUT /content/:id/collections`
   * replaces them). A failure here does not undo the save; it is said, and
   * the composer moves on. Resolves `true` when the session ended.
   */
  async function syncCollections(
    postId: number,
    wanted: number[]
  ): Promise<boolean> {
    try {
      await setCollections.mutateAsync({ postId, collectionIds: wanted })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        sessionExpired()
        return true
      }
      toast.error(
        t('collections.syncFailed', {
          reason: tErrors(
            error instanceof ApiError ? postErrorKey(error) : 'generic'
          ),
        })
      )
    }
    return false
  }

  function afterSave(post: OwnerPost, intent: SaveIntent) {
    if (intent === 'publish') {
      toast.success(isPublished ? t('savedToast') : t('publishedToast'))
      if (saved) {
        setLeaving(true)
        router.push('/posts')
      } else leaveNewPost(post.id, intent)
      return
    }
    toast.success(t('draftToast'))
    if (!saved) {
      leaveNewPost(post.id, intent)
      return
    }
    setDraftState((current) => ({
      ...current,
      gallery: galleryFromPost(post),
      upload: savedUpload(post) ?? current.upload,
      // Saved as free, the post lost its tier links: nothing to keep.
      tiers:
        post.isPublic && current.tiers.mode === 'keep'
          ? { mode: 'pick', ids: [] }
          : current.tiers,
    }))
    setCheckedFor(null)
  }

  /**
   * A new post's first save worked: send its queued attachments, then move
   * on (published → the list; draft → its edit page). If any fail, stay and
   * say so; the owner retries, removes them or continues without them.
   */
  function leaveNewPost(id: number, intent: SaveIntent) {
    if (attachments.unsentCount() === 0) {
      moveOn(id, intent)
      return
    }
    setCreated({ id, intent })
    void attachments.sendQueued(id).then(() => afterAttachments(id, intent))
  }

  function moveOn(id: number, intent: SaveIntent) {
    // A double click on "continue", or a remove after it, must not navigate
    // twice.
    if (movedOn.current) return
    movedOn.current = true
    setLeaving(true)
    if (intent === 'publish') router.push('/posts')
    // Keep writing on the saved draft.
    else router.replace(`/posts/${id}/edit`)
  }

  /** Moves on once every picked file is on the post or removed. */
  function afterAttachments(id: number, intent: SaveIntent) {
    if (attachments.unsentCount() === 0) moveOn(id, intent)
  }

  function addAttachments(files: File[]) {
    if (movedOn.current) return
    const postId = saved?.id ?? created?.id ?? null
    const after = created
    void attachments.add(files, postId).then(() => {
      if (after) afterAttachments(after.id, after.intent)
    })
  }

  function retryAttachment(key: number) {
    const postId = saved?.id ?? created?.id
    if (postId === undefined) return
    const after = created
    void attachments.retry(key, postId).then(() => {
      if (after) afterAttachments(after.id, after.intent)
    })
  }

  function discardAttachment(key: number) {
    attachments.discard(key)
    if (created) afterAttachments(created.id, created.intent)
  }

  const failedAttachments = attachments.items.filter(
    (item) => item.status === 'failed'
  ).length
  const sendingAttachments = attachments.items.some(
    (item) => item.status === 'uploading' || item.status === 'queued'
  )

  const titleInvalid = problems.includes('title')
  const tiersError = problems.includes('tiers')
    ? t('access.tiersRequired')
    : serverTierError
      ? tErrors('tierRequired')
      : null

  const publishLabel =
    pendingIntent === 'publish'
      ? t('saving')
      : isPublished
        ? t('saveChanges')
        : t('publish')
  const attachmentBlock = (
    <PostAttachments
      viewerId={viewerId}
      postId={saved?.id ?? created?.id ?? null}
      attachments={saved?.attachments ?? []}
      queue={attachments.items}
      onAdd={addAttachments}
      onRetry={retryAttachment}
      onDiscard={discardAttachment}
      afterSave={
        created && !leaving && failedAttachments > 0 && !sendingAttachments
          ? {
              intent: created.intent,
              failed: failedAttachments,
              onContinue: () => moveOn(created.id, created.intent),
            }
          : null
      }
      onSessionExpired={sessionExpired}
    />
  )

  return (
    <div>
      {/* `ComposerView.tsx:950-987` @ a20b536 */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="flex items-center gap-3">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="gap-1.5 px-3 text-muted-foreground hover:text-foreground"
          >
            <Link href="/posts">
              <ArrowRight aria-hidden className="ltr:rotate-180" />
              <span>{t('back')}</span>
            </Link>
          </Button>
          <div aria-hidden className="h-5 w-px bg-border" />
          <div>
            <h1 className="text-subtitle font-bold text-foreground sm:text-title-sm">
              {saved ? t('editTitle') : t('createTitle')}
            </h1>
            <p className="mt-0.5 text-label text-muted-foreground">
              {t('subtitle')}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setPreviewOpen(true)}
        >
          <Eye aria-hidden />
          <span>{t('previewButton')}</span>
        </Button>
      </div>

      {noPage ? (
        <div className="mb-5">
          <PostsAliasNotice />
        </div>
      ) : null}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="grid min-w-0 flex-1 gap-5">
          {/* Saved, with attachments still to settle: the post is on the
              server now and moving on reloads it, so edits here would be
              lost. Only the attachments stay live. */}
          <fieldset
            disabled={created !== null}
            className="grid min-w-0 gap-5 disabled:opacity-60"
          >
            {/* Zone 1 (`ComposerView.tsx:993-1130` @ a20b536) */}
            <Card className="gap-0 p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-label font-semibold text-muted-foreground">
                  {t('zoneOne')}
                  {draft.media !== null ? ` ${t('optional')}` : null}
                </span>
                {words > 0 ? (
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {t('wordCount', { count: words })}
                  </span>
                ) : null}
              </div>
              <label htmlFor={`${ids}-title`} className="sr-only">
                {t('titleLabel')}
              </label>
              <Input
                id={`${ids}-title`}
                type="text"
                value={draft.title}
                maxLength={MAX_POST_TITLE}
                placeholder={t('titlePlaceholder')}
                aria-invalid={titleInvalid || undefined}
                aria-describedby={
                  titleInvalid ? `${ids}-title-error` : undefined
                }
                onChange={(event) => setDraft({ title: event.target.value })}
                className="bg-muted/40 text-body font-bold"
              />
              {titleInvalid ? (
                <p
                  id={`${ids}-title-error`}
                  role="alert"
                  className="mt-1.5 text-label text-destructive"
                >
                  {t('titleRequired')}
                </p>
              ) : null}
              {saved?.bodyFormat === 'plain' && saved.text.trim() ? (
                <p className="mt-3 rounded-md bg-muted px-3 py-2 text-label text-muted-foreground">
                  {t('plainConversionNote')}
                </p>
              ) : null}
              <div className="mt-3">
                <PostBodyEditor
                  initial={initialBody}
                  isPublic={draft.access === 'free'}
                  editable={created === null}
                  onChange={(parts) => setDraft(parts)}
                  toolbarEnd={
                    draft.access !== 'free' ? (
                      <button
                        type="button"
                        aria-expanded={teaserOpen}
                        aria-controls={`${ids}-teaser`}
                        onClick={() => setTeaserOpen((open) => !open)}
                        className="cursor-pointer rounded-sm text-label font-semibold text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {teaserOpen ? t('teaser.close') : t('teaser.open')}
                      </button>
                    ) : null
                  }
                />
              </div>
              {draft.access !== 'free' && teaserOpen ? (
                <div
                  id={`${ids}-teaser`}
                  className="mt-3 rounded-md border bg-muted/60 p-3"
                >
                  <label
                    htmlFor={`${ids}-teaser-input`}
                    className="mb-1.5 block text-label font-semibold text-foreground"
                  >
                    {t('teaser.label')}
                  </label>
                  <Textarea
                    id={`${ids}-teaser-input`}
                    rows={2}
                    value={draft.textPreview}
                    onChange={(event) =>
                      setDraft({ textPreview: event.target.value })
                    }
                    className="min-h-17"
                  />
                </div>
              ) : null}
            </Card>
          </fieldset>

          {/* Zone 2 (`ComposerView.tsx:1133-1760` @ a20b536) */}
          <Card
            aria-labelledby={`${ids}-media`}
            className="gap-0 p-5"
            role="group"
          >
            <fieldset
              disabled={created !== null}
              className="min-w-0 disabled:opacity-60"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
                <div>
                  <h2
                    id={`${ids}-media`}
                    className="text-body font-bold text-foreground"
                  >
                    {t('mediaChoice.title')}
                  </h2>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {t('mediaChoice.hint')}
                  </p>
                </div>
                {draft.media !== null && canChooseMedia ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => chooseMedia(null)}
                  >
                    <Trash2 aria-hidden />
                    {t('mediaChoice.removeBlock')}
                  </Button>
                ) : null}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {choices.map(({ kind, Icon }) => {
                  const active =
                    kind === 'none'
                      ? draft.media === null
                      : draft.media === kind
                  return (
                    <button
                      key={kind}
                      type="button"
                      aria-pressed={active}
                      // A saved media post keeps its block: the routes
                      // cannot change a post's type.
                      disabled={busy || (!active && !canChooseMedia)}
                      onClick={() => {
                        if (active) return
                        if (kind === 'none') chooseMedia(null)
                        else pickMedia(kind)
                      }}
                      className={cn(
                        'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border px-2.5 py-3 text-label font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground'
                      )}
                    >
                      <Icon aria-hidden className="size-4" />
                      <span className="truncate">
                        {t(`mediaChoice.${kind}`)}
                      </span>
                    </button>
                  )
                })}
              </div>
              {draft.media === null ? (
                <div className="mt-4 rounded-md border border-dashed bg-muted/40 px-4 py-5 text-center">
                  <p className="text-body-sm font-medium text-muted-foreground">
                    {t('mediaChoice.noneNote')}
                  </p>
                </div>
              ) : null}
              {draft.media === null || draft.media === 'attachment' ? null : (
                <div className="mt-5 grid gap-2">
                  {draft.media === 'gallery' ? (
                    <PostGalleryField
                      viewerId={viewerId}
                      items={draft.gallery}
                      onUpdate={(update) =>
                        setDraftState((current) => ({
                          ...current,
                          gallery: update(current.gallery),
                        }))
                      }
                      onNoPage={() => setNoPage(true)}
                      onSessionExpired={sessionExpired}
                    />
                  ) : draft.media === 'poll' ? (
                    <PostPollField
                      poll={draft.poll}
                      onChange={(poll) => setDraft({ poll })}
                      showRequired={problems.includes('poll')}
                    />
                  ) : (
                    <PostMediaField
                      key={draft.media}
                      viewerId={viewerId}
                      kind={draft.media}
                      upload={draft.upload}
                      onUploaded={(upload) =>
                        setDraftState((current) => ({ ...current, upload }))
                      }
                      onNoPage={() => setNoPage(true)}
                      onSessionExpired={sessionExpired}
                      showRequired={problems.includes('media')}
                      ref={mediaBlock}
                    />
                  )}
                </div>
              )}
              {fileKinds.map((kind) => (
                <input
                  key={kind}
                  ref={(node) => {
                    if (node) pickers.current[kind] = node
                    else delete pickers.current[kind]
                  }}
                  type="file"
                  accept={pickerTypes[kind].join(',')}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  data-testid={`post-${kind}-picker`}
                  onChange={(event) => picked(kind, event)}
                />
              ))}
            </fieldset>
            {/* Outside the fieldset: after a new post's first save, its
                attachments stay live while everything else is locked. A
                post that already holds files keeps showing them under any
                other block. */}
            {showAttachments ? (
              <div
                className={cn(
                  'mt-5',
                  draft.media !== 'attachment' && draft.media !== null
                    ? 'border-t pt-5'
                    : null
                )}
              >
                {attachmentBlock}
              </div>
            ) : null}
          </Card>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20 lg:w-77.5 lg:shrink-0">
          <Card className="gap-5 p-5">
            <fieldset
              disabled={created !== null}
              className="min-w-0 disabled:opacity-60"
            >
              <PostAccessPanel
                viewerId={viewerId}
                access={draft.access}
                tiers={draft.tiers}
                canKeep={saved !== null && accessOf(saved) === 'tiers'}
                tiersError={tiersError}
                onAccessChange={(access) => setDraft({ access })}
                onTiersChange={(tiers) => setDraft({ tiers })}
              />
              <div className="mt-5 border-t pt-4">
                <PostCollectionsField
                  viewerId={viewerId}
                  value={collectionIds}
                  onChange={setCollectionIds}
                  onNoPage={() => setNoPage(true)}
                />
              </div>
            </fieldset>
            {formError ? (
              <p
                role="alert"
                className="rounded-md bg-red-50 px-3 py-2.5 text-label font-medium text-red-700 dark:bg-red-500/10 dark:text-red-300"
              >
                {formError}
              </p>
            ) : null}
            {/* `ComposerView.tsx:1997-2010` @ a20b536 */}
            <div className="grid gap-2 border-t pt-4">
              <Button
                type="button"
                className="w-full"
                disabled={busy}
                onClick={() => submit('publish')}
              >
                {publishLabel}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setPreviewOpen(true)}
              >
                <Eye aria-hidden />
                <span>{t('previewButton')}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={busy}
                onClick={() => submit('draft')}
              >
                {pendingIntent === 'draft'
                  ? t('saving')
                  : isPublished
                    ? t('moveToDraft')
                    : t('saveDraft')}
              </Button>
              {isPublished ? (
                <p className="text-caption leading-5 text-muted-foreground">
                  {t('moveToDraftHint')}
                </p>
              ) : null}
            </div>
          </Card>
        </aside>
      </div>

      {previewOpen ? (
        <PostPreviewDialog
          viewerId={viewerId}
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          draft={draft}
          author={author}
          creatorId={viewerId}
          createdAt={createdAt}
          publishLabel={publishLabel}
          publishDisabled={busy}
          onPublish={() => {
            setPreviewOpen(false)
            submit('publish')
          }}
        />
      ) : null}
    </div>
  )
}

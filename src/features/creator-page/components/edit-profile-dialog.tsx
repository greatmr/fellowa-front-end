'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon, UserIcon, XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { FormAlert, type FormFailure } from '@/components/common/form-alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  useDeleteImageMutation,
  useOwnImagesQuery,
  useSetCurrentImageMutation,
  useUpdateAboutMutation,
  useUpdateCategoryMutation,
  useUploadImageMutation,
} from '@/features/creator-page/api/profile-hooks'
import {
  EMPTY_GALLERY_DRAFT,
  type GalleryDraft,
  canStageUpload,
  galleryPlan,
  keptImages,
  selectedTile,
  stagePick,
  stageRemoval,
  stageUpload,
} from '@/features/creator-page/lib/image-gallery-draft'
import { profileImageProblem } from '@/features/creator-page/lib/profile-image'
import {
  ABOUT_LINK_FIELDS,
  ABOUT_TEXT_MAX,
  PAGE_NAME_MAX,
  PAGE_NAME_MIN,
  aboutChanges,
  categoryChange,
  createEditProfileSchema,
  editProfileValues,
  type EditProfileValues,
} from '@/features/creator-page/schemas/edit-profile'
import type {
  CreatorImageKind,
  CreatorProfile,
  PageCategory,
} from '@/features/creator-page/types/creator-page'
import { useRouter } from '@/i18n/navigation'
import { ApiError, apiErrorDetail } from '@/lib/api/errors'
import { cn } from '@/lib/utils'

import { ImageGalleryField } from './image-gallery-field'

/** Where a trigger opens the dialog: `top` is the page name. */
export type EditProfileSection = 'top' | 'cover' | 'avatar' | 'about'

type SaveStep = 'about' | 'category' | 'image'

/** The prototype's field label and text: 12.5px semibold, 13px (:107, :2241). */
const FIELD_LABEL = 'text-label font-semibold text-foreground'
const FIELD_TEXT = 'text-body-sm md:text-body-sm'

/** The links in the prototype's order (:2295-2326), with Twitter/X added. */
const LINK_FIELDS_SHOWN = [
  'instagram',
  'youtube',
  'telegram',
  'twitter',
  'website',
].flatMap((kind) => ABOUT_LINK_FIELDS.filter(([, k]) => k === kind))
/** Saved in the prototype's order: the cover, then the avatar. */
const IMAGE_KINDS = ['cover', 'avatar'] as const satisfies CreatorImageKind[]

/**
 * Whether a failed upload may have been stored anyway: no answer (timeout,
 * dropped connection), a server error, or an answer that could not be read.
 */
function uploadOutcomeUnknown(error: ApiError) {
  return (
    error.isNetworkError ||
    error.status === undefined ||
    error.status >= 500 ||
    error.code === 'INVALID_IMAGE_RESPONSE'
  )
}

/** The message key for a failed save, by the step that failed. */
function errorKey(error: ApiError, step: SaveStep) {
  if (error.code === 'USER_ALIAS_REQUIRED') return 'noPage'
  if (error.status === 401) return 'sessionExpired'
  if (step === 'image') {
    if (error.code === 'USER_IMAGE_LIMIT_REACHED') return 'imageLimit'
    if (error.code === 'USER_IMAGE_NOT_FOUND') return 'imageNotFound'
    if (error.status === 413) return 'imageTooLarge'
    if (error.status === 415) return 'imageType'
    return 'imageFailed'
  }
  if (error.code === 'USER_CATEGORY_NOT_FOUND') return 'categoryNotFound'
  if (error.status === 400) return 'invalid'
  return 'failed'
}

/**
 * Edit how the page presents its creator (FE-PAGE-07, FQ-41; presentation
 * `CreatorProfileView` :2132-2365 @ af4966f), in the prototype's order:
 * cover, avatar, page name and category, short bio, full About text, links
 * (with Twitter/X, which the prototype lacks) and the show-public-stats
 * switch. The cover and the avatar are galleries of the creator's own
 * uploads (FE-PAGE-08 Part B, BE-USER-12): picking, uploading and removing
 * are staged and sent on save, as the prototype stages its picked image, so
 * cancel discards everything. Save sends only what changed: `PUT
 * /user/about`, `PUT /user/category`, then for the cover and the avatar, in
 * that order, `DELETE /user/images/:id`, `POST /user/images` and `PUT
 * /user/images/:id/current`. A step that succeeded is not re-sent after a
 * later one fails, and the page is re-rendered from the server whenever
 * anything was saved. Opens scrolled to and focused on `section`. Laid out as
 * the prototype's modal (FE-PAGE-08): no description, no helper lines, the
 * footer at the end of the scrolling form. Not ported: preset images (owner
 * 2026-12-06: the creator's own uploads instead), image URLs; the category
 * is a picker, since the contract takes an id.
 */
export function EditProfileDialog({
  viewerId,
  profile,
  categories,
  section,
  open,
  onClose,
}: {
  viewerId: number
  profile: CreatorProfile
  categories: PageCategory[]
  section: EditProfileSection
  open: boolean
  onClose: () => void
}) {
  const t = useTranslations('creatorPage.editProfile')
  const tLinks = useTranslations('creatorPage.links')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const about = useUpdateAboutMutation(viewerId)
  const category = useUpdateCategoryMutation(viewerId)
  const uploadImage = useUploadImageMutation(viewerId)
  const setCurrentImage = useSetCurrentImageMutation(viewerId)
  const deleteImage = useDeleteImageMutation(viewerId)
  const galleries = {
    cover: useOwnImagesQuery(viewerId, 'cover'),
    avatar: useOwnImagesQuery(viewerId, 'avatar'),
  }

  // What the server holds, as far as this dialog knows: the page it opened
  // from, then each step it saved.
  const [baseline, setBaseline] = useState(() => editProfileValues(profile))
  const [drafts, setDrafts] = useState<Record<CreatorImageKind, GalleryDraft>>({
    cover: EMPTY_GALLERY_DRAFT,
    avatar: EMPTY_GALLERY_DRAFT,
  })
  const [imageProblem, setImageProblem] = useState<
    Partial<Record<CreatorImageKind, 'type' | 'size'>>
  >({})
  const [failure, setFailure] = useState<FormFailure | null>(null)
  const [saving, setSaving] = useState(false)
  // `saving` reaches the form only after a render; this stops a second
  // submit in the same tick.
  const inFlight = useRef(false)
  // Where each section's focus lands when the dialog opens on it.
  const coverTarget = useRef<HTMLButtonElement | null>(null)
  const avatarTarget = useRef<HTMLButtonElement | null>(null)
  const topTarget = useRef<HTMLInputElement | null>(null)
  const aboutTarget = useRef<HTMLTextAreaElement | null>(null)

  // A staged image's preview URL lives as long as it is staged.
  const coverPreview = drafts.cover.upload?.preview ?? null
  const avatarPreview = drafts.avatar.upload?.preview ?? null
  useEffect(
    () => () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview)
    },
    [coverPreview]
  )
  useEffect(
    () => () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview)
    },
    [avatarPreview]
  )

  const form = useForm<EditProfileValues>({
    resolver: zodResolver(
      createEditProfileSchema({
        pageNameLength: t('validation.pageNameLength', {
          min: PAGE_NAME_MIN,
          max: PAGE_NAME_MAX,
        }),
        aboutTextLength: t('validation.aboutTextLength', {
          max: ABOUT_TEXT_MAX,
        }),
        link: t('validation.link'),
      })
    ),
    defaultValues: baseline,
  })

  const imagesOf = (kind: CreatorImageKind) => galleries[kind].data ?? []

  function updateDraft(
    kind: CreatorImageKind,
    update: (draft: GalleryDraft) => GalleryDraft
  ) {
    setDrafts((current) => ({ ...current, [kind]: update(current[kind]) }))
  }

  function pickImage(
    kind: CreatorImageKind,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]
    // The same file can be picked again after a refusal.
    event.target.value = ''
    if (!file || !canStageUpload(drafts[kind], imagesOf(kind))) return
    const problem = profileImageProblem(file)
    setImageProblem((current) => ({ ...current, [kind]: problem ?? undefined }))
    if (problem) return
    const preview = URL.createObjectURL(file)
    updateDraft(kind, (draft) => stageUpload(draft, { file, preview }))
  }

  function removeTile(kind: CreatorImageKind, tile: number | 'upload') {
    setImageProblem((current) => ({ ...current, [kind]: undefined }))
    updateDraft(kind, (draft) => stageRemoval(draft, tile))
  }

  /**
   * Sends one gallery's staged changes, calling `onSaved` after each request
   * that succeeded, and drops each from the draft so a retry does not resend
   * it.
   */
  async function saveGallery(kind: CreatorImageKind, onSaved: () => void) {
    const plan = galleryPlan(drafts[kind], imagesOf(kind))
    if (plan === null) return
    for (const id of plan.deletes) {
      await deleteImage.mutateAsync({ kind, id })
      onSaved()
      updateDraft(kind, (draft) => ({
        ...draft,
        deleted: draft.deleted.filter((item) => item !== id),
      }))
    }
    if (plan.upload) {
      try {
        await uploadImage.mutateAsync({ kind, file: plan.upload })
      } catch (error) {
        // No answer, or one that could not be read: the file may be stored
        // already. Drop it and re-read the gallery, so a retry cannot add a
        // second copy; the creator sees whether it arrived.
        if (!(error instanceof ApiError) || uploadOutcomeUnknown(error)) {
          updateDraft(kind, (draft) => stageRemoval(draft, 'upload'))
          void galleries[kind].refetch()
        }
        throw error
      }
      onSaved()
      // Now the current image: nothing left to pick for it.
      updateDraft(kind, (draft) => ({
        ...draft,
        upload: null,
        pick: draft.pick === 'upload' ? null : draft.pick,
      }))
    }
    if (plan.current !== null) {
      await setCurrentImage.mutateAsync({ kind, id: plan.current })
      onSaved()
      updateDraft(kind, (draft) => ({ ...draft, pick: null }))
    }
  }

  async function save(values: EditProfileValues) {
    if (inFlight.current) return
    inFlight.current = true
    setSaving(true)
    setFailure(null)
    let saved = false
    let step: SaveStep = 'about'
    try {
      const aboutPayload = aboutChanges(values, baseline)
      if (Object.keys(aboutPayload).length > 0) {
        await about.mutateAsync(aboutPayload)
        saved = true
        setBaseline((current) => ({
          ...values,
          categoryId: current.categoryId,
        }))
      }
      step = 'category'
      const categoryId = categoryChange(values, baseline)
      if (categoryId !== null) {
        await category.mutateAsync(categoryId)
        saved = true
        setBaseline((current) => ({
          ...current,
          categoryId: values.categoryId,
        }))
      }
      step = 'image'
      for (const kind of IMAGE_KINDS) {
        await saveGallery(kind, () => {
          saved = true
        })
      }
      if (saved) toast.success(t('saved'))
      onClose()
    } catch (error) {
      // What was saved before the failing step stays saved: say so.
      if (saved) toast.success(t('partlySaved'))
      setFailure({
        message: t(
          `errors.${error instanceof ApiError ? errorKey(error, step) : 'failed'}`
        ),
        detail: apiErrorDetail(error),
      })
    } finally {
      inFlight.current = false
      setSaving(false)
      // The page is rendered on the server: re-read it, so it (and the next
      // opening of this dialog) shows what was saved.
      if (saved) router.refresh()
    }
  }

  /** One gallery's props: its tiles (the staged file first), state, handlers. */
  function galleryField(kind: CreatorImageKind) {
    const draft = drafts[kind]
    const images = imagesOf(kind)
    const query = galleries[kind]
    const problem = imageProblem[kind]
    return {
      tiles: [
        ...(draft.upload
          ? [{ key: 'upload' as const, url: draft.upload.preview }]
          : []),
        ...keptImages(draft, images).map((image) => ({
          key: image.id,
          url: image.url,
        })),
      ],
      selected: selectedTile(draft, images),
      loading: query.isPending,
      canUpload: canStageUpload(draft, images),
      problem: problem
        ? t(problem === 'type' ? 'errors.imageType' : 'errors.imageTooLarge')
        : query.isError
          ? t('errors.galleryFailed')
          : null,
      onPick: (event: ChangeEvent<HTMLInputElement>) => pickImage(kind, event),
      onSelect: (tile: number | 'upload') =>
        updateDraft(kind, (current) => stagePick(current, tile)),
      onRemove: (tile: number | 'upload') => removeTile(kind, tile),
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onClose()
      }}
    >
      <DialogContent
        closeLabel={tCommon('close')}
        showCloseButton={false}
        // The prototype's modal has no description line.
        aria-describedby={undefined}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-md border-input bg-card p-0 shadow-panel sm:max-w-xl"
        onOpenAutoFocus={(event) => {
          const element = {
            top: topTarget,
            cover: coverTarget,
            avatar: avatarTarget,
            about: aboutTarget,
          }[section].current
          if (!element) return
          event.preventDefault()
          element.focus({ preventScroll: true })
          element.scrollIntoView({
            block: section === 'top' ? 'nearest' : 'center',
          })
        }}
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b px-5 py-4 text-start">
          {/* 15.5px: the prototype's modal title (:2145). */}
          <DialogTitle className="flex items-center gap-2 text-[0.96875rem] font-bold">
            <UserIcon aria-hidden className="size-4.5 text-link" />
            {t('title')}
          </DialogTitle>
          <DialogClose
            disabled={saving}
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none"
          >
            <XIcon aria-hidden className="size-4" />
            <span className="sr-only">{tCommon('close')}</span>
          </DialogClose>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(save)(event)}
            noValidate
            aria-busy={saving}
            // The form scrolls, its footer last, as designed (:2160-2163).
            className="min-h-0 flex-1 scrollbar-thin overflow-y-auto overscroll-contain p-5"
          >
            <fieldset disabled={saving} className="grid min-w-0 gap-5">
              <ImageGalleryField
                label={t('cover.label')}
                uploadLabel={t('cover.upload')}
                imageAlt={t('cover.previewAlt')}
                shape="cover"
                pickRef={coverTarget}
                {...galleryField('cover')}
              />

              <ImageGalleryField
                label={t('avatar.label')}
                uploadLabel={t('avatar.upload')}
                imageAlt={t('avatar.previewAlt')}
                shape="avatar"
                pickRef={avatarTarget}
                {...galleryField('avatar')}
              />

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="pageName"
                  render={({ field }) => (
                    <FormItem className="gap-1.5">
                      <FormLabel className={FIELD_LABEL}>
                        {t('pageName.label')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          ref={(element) => {
                            field.ref(element)
                            topTarget.current = element
                          }}
                          autoComplete="off"
                          className={FIELD_TEXT}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <FormItem className="gap-1.5">
                      {categories.length === 0 ? (
                        // Nothing to pick: a heading, not a label for nothing.
                        <>
                          <p className={FIELD_LABEL}>{t('category.label')}</p>
                          <p className="text-label text-muted-foreground">
                            {t('category.unavailable')}
                          </p>
                        </>
                      ) : (
                        <>
                          <FormLabel className={FIELD_LABEL}>
                            {t('category.label')}
                          </FormLabel>
                          {/* A picker, not the prototype's text field: the
                              contract takes a category id (FE-PAGE-07). */}
                          <Select
                            name={field.name}
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={saving}
                          >
                            <FormControl>
                              <SelectTrigger
                                ref={field.ref}
                                className="h-10 w-full text-body-sm"
                              >
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {categories.map((item) => (
                                <SelectItem
                                  key={item.id}
                                  value={String(item.id)}
                                >
                                  {item.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FormItem className="gap-1.5">
                    <FormLabel className={FIELD_LABEL}>
                      {t('bio.label')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={2}
                        className={cn(
                          FIELD_TEXT,
                          'field-sizing-fixed resize-none leading-relaxed'
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="aboutText"
                render={({ field }) => (
                  <FormItem className="gap-1.5">
                    <FormLabel className={FIELD_LABEL}>
                      {t('aboutText.label')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        ref={(element) => {
                          field.ref(element)
                          aboutTarget.current = element
                        }}
                        rows={4}
                        className={cn(
                          FIELD_TEXT,
                          'field-sizing-fixed resize-none leading-relaxed'
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-3 border-t pt-4">
                <h3 className="text-body-sm font-bold text-foreground">
                  {t('links.title')}
                </h3>
                {/* Placeholders only, as designed; each field is named for
                    assistive technology. */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {LINK_FIELDS_SHOWN.map(([name, kind]) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field }) => (
                        <FormItem className="gap-1.5">
                          <FormControl>
                            <Input
                              {...field}
                              type="url"
                              dir="ltr"
                              inputMode="url"
                              autoComplete="off"
                              aria-label={tLinks(kind)}
                              placeholder={t(`links.placeholder.${kind}`)}
                              className={FIELD_TEXT}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="border-t pt-4">
                <FormField
                  control={form.control}
                  name="showPublicStats"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 rounded-md border bg-muted/70 px-3.5 py-3 dark:bg-white/3">
                      <div className="grid min-w-0 gap-0.5 text-start">
                        <FormLabel className="text-body-sm font-semibold text-foreground">
                          {t('stats.label')}
                        </FormLabel>
                        <FormDescription className="text-caption leading-relaxed">
                          {t('stats.hint')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </fieldset>

            {failure ? <FormAlert failure={failure} className="mt-4" /> : null}

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t pt-4">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={onClose}
              >
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                size="sm"
                className="px-5"
                disabled={saving}
              >
                {saving ? (
                  <LoaderCircleIcon
                    aria-hidden
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : null}
                {saving ? t('saving') : t('save')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

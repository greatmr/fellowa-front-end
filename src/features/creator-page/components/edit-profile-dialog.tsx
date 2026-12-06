'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ImageIcon, LoaderCircleIcon, UserIcon, XIcon } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import {
  type ChangeEvent,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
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
  useSaveImageMutation,
  useUpdateAboutMutation,
  useUpdateCategoryMutation,
} from '@/features/creator-page/api/profile-hooks'
import {
  PROFILE_IMAGE_TYPES,
  profileImageProblem,
} from '@/features/creator-page/lib/profile-image'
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
  CreatorProfile,
  PageCategory,
  ProfileImageType,
} from '@/features/creator-page/types/creator-page'
import { useRouter } from '@/i18n/navigation'
import { ApiError, apiErrorDetail } from '@/lib/api/errors'
import { cn } from '@/lib/utils'

/** Where a trigger opens the dialog: `top` is the page name. */
export type EditProfileSection = 'top' | 'cover' | 'avatar' | 'about'

/** What happens to one image on save. */
type ImageDraft =
  | { kind: 'keep' }
  | { kind: 'replace'; file: File; preview: string }
  | { kind: 'remove' }

type SaveStep = 'about' | 'category' | 'image'

const KEEP: ImageDraft = { kind: 'keep' }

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
const AVATAR: ProfileImageType = 0
const COVER: ProfileImageType = 1

/** The message key for a failed save, by the step that failed. */
function errorKey(error: ApiError, step: SaveStep) {
  if (error.code === 'USER_ALIAS_REQUIRED') return 'noPage'
  if (error.status === 401) return 'sessionExpired'
  if (step === 'image') {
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
 * switch. Images are staged and sent on save, so cancel discards everything.
 * Save sends only what changed: `PUT /user/about`, `PUT /user/category`, then
 * `POST`/`DELETE /user/image` for the cover and the avatar, in that order. A
 * step that succeeded is not re-sent after a later one fails, and the page is
 * re-rendered from the server whenever anything was saved. Opens scrolled to
 * and focused on `section`. Laid out as the prototype's modal (FE-PAGE-08):
 * no description, no helper lines, the footer at the end of the scrolling
 * form. Not ported: preset images (owner 2026-12-06: upload only), image
 * URLs; the category is a picker, since the contract takes an id.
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
  const image = useSaveImageMutation(viewerId)

  // What the server holds, as far as this dialog knows: the page it opened
  // from, then each step it saved.
  const [baseline, setBaseline] = useState(() => editProfileValues(profile))
  const [cover, setCover] = useState<ImageDraft>(KEEP)
  const [avatar, setAvatar] = useState<ImageDraft>(KEEP)
  const [imageProblem, setImageProblem] = useState<
    Partial<Record<ProfileImageType, 'type' | 'size'>>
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
  const coverPreview = cover.kind === 'replace' ? cover.preview : null
  const avatarPreview = avatar.kind === 'replace' ? avatar.preview : null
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

  function pickImage(
    type: ProfileImageType,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]
    // The same file can be picked again after a refusal.
    event.target.value = ''
    if (!file) return
    const problem = profileImageProblem(file)
    setImageProblem((current) => ({ ...current, [type]: problem ?? undefined }))
    if (problem) return
    const draft: ImageDraft = {
      kind: 'replace',
      file,
      preview: URL.createObjectURL(file),
    }
    if (type === COVER) setCover(draft)
    else setAvatar(draft)
  }

  function removeImage(type: ProfileImageType) {
    setImageProblem((current) => ({ ...current, [type]: undefined }))
    // Removing a staged image is an undo (the current image shows again,
    // and can be removed in turn); otherwise the current image goes on save.
    const staged = (type === COVER ? cover : avatar).kind === 'replace'
    const current = type === COVER ? profile.coverUrl : profile.avatarUrl
    const draft: ImageDraft =
      staged || current === null ? KEEP : { kind: 'remove' }
    if (type === COVER) setCover(draft)
    else setAvatar(draft)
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
      for (const [type, draft, setDraft] of [
        [COVER, cover, setCover],
        [AVATAR, avatar, setAvatar],
      ] as const) {
        if (draft.kind === 'keep') continue
        await image.mutateAsync({
          type,
          file: draft.kind === 'replace' ? draft.file : null,
        })
        saved = true
        setDraft(KEEP)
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

  const coverShown =
    cover.kind === 'replace'
      ? cover.preview
      : cover.kind === 'remove'
        ? null
        : profile.coverUrl
  const avatarShown =
    avatar.kind === 'replace'
      ? avatar.preview
      : avatar.kind === 'remove'
        ? null
        : profile.avatarUrl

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
              <ImageSection
                label={t('cover.label')}
                uploadLabel={t('cover.upload')}
                problem={imageProblem[COVER]}
                pickRef={coverTarget}
                onPick={(event) => pickImage(COVER, event)}
                onRemove={() => removeImage(COVER)}
                removeLabel={t('remove')}
                image={coverShown}
                imageAlt={t('cover.previewAlt')}
                shape="cover"
              />

              <ImageSection
                label={t('avatar.label')}
                uploadLabel={t('avatar.upload')}
                problem={imageProblem[AVATAR]}
                pickRef={avatarTarget}
                onPick={(event) => pickImage(AVATAR, event)}
                onRemove={() => removeImage(AVATAR)}
                removeLabel={t('remove')}
                image={avatarShown}
                imageAlt={t('avatar.previewAlt')}
                shape="avatar"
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

/**
 * One image, laid out as the prototype's picker (:2165-2236): the label with
 * an «upload» link at its end, then a row of tiles (four across for the
 * cover, 48px squares for the avatar). Today the row holds the current or
 * staged image, framed as the selected tile, with a remove control on it;
 * the creator's earlier uploads join the row with the image gallery
 * (BE-USER-12, FE-PAGE-08 Part B). Without an image, an empty tile opens the
 * picker. Staged until save.
 */
function ImageSection({
  label,
  uploadLabel,
  problem,
  pickRef,
  onPick,
  onRemove,
  removeLabel,
  image,
  imageAlt,
  shape,
}: {
  label: string
  uploadLabel: string
  problem: 'type' | 'size' | undefined
  pickRef: Ref<HTMLButtonElement>
  onPick: (event: ChangeEvent<HTMLInputElement>) => void
  onRemove: () => void
  removeLabel: string
  image: string | null
  imageAlt: string
  shape: 'cover' | 'avatar'
}) {
  const t = useTranslations('creatorPage.editProfile')
  const input = useRef<HTMLInputElement | null>(null)
  const headingId = useId()
  const tile =
    shape === 'cover'
      ? 'relative h-14 overflow-hidden rounded-md border-2'
      : 'relative size-12 overflow-hidden rounded-md border-2'

  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id={headingId} className={FIELD_LABEL}>
          {label}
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
        <button
          ref={pickRef}
          type="button"
          aria-describedby={headingId}
          onClick={() => input.current?.click()}
          className="rounded-sm text-label font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {uploadLabel}
        </button>
      </div>
      <div
        className={
          shape === 'cover'
            ? 'grid grid-cols-4 gap-2'
            : 'flex items-center gap-2.5'
        }
      >
        {image ? (
          <div className={cn(tile, 'border-primary')}>
            <Image
              src={image}
              alt={imageAlt}
              width={shape === 'cover' ? 240 : 96}
              height={shape === 'cover' ? 112 : 96}
              unoptimized
              className="size-full object-cover"
            />
            <button
              type="button"
              onClick={onRemove}
              aria-label={removeLabel}
              aria-describedby={headingId}
              title={removeLabel}
              className="absolute end-1 top-1 flex size-5 items-center justify-center rounded-full bg-black/60 text-white transition-colors after:absolute after:-inset-0.5 hover:bg-destructive focus-visible:outline-2 focus-visible:outline-ring"
            >
              <XIcon aria-hidden className="size-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            aria-label={uploadLabel}
            aria-describedby={headingId}
            onClick={() => input.current?.click()}
            className={cn(
              tile,
              'flex items-center justify-center border-dashed border-input text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring'
            )}
          >
            <ImageIcon aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {problem ? (
        <p role="alert" className="text-label text-destructive">
          {problem === 'type'
            ? t('errors.imageType')
            : t('errors.imageTooLarge')}
        </p>
      ) : null}
    </section>
  )
}

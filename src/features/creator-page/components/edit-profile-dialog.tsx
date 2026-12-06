'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CameraIcon, ImageIcon, LoaderCircleIcon, UserIcon } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import {
  type ChangeEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { FormAlert, type FormFailure } from '@/components/common/form-alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { publicPageTitle } from '@/lib/page-name'

/** Where a trigger opens the dialog: `top` is the page name. */
export type EditProfileSection = 'top' | 'cover' | 'avatar' | 'about'

/** What happens to one image on save. */
type ImageDraft =
  | { kind: 'keep' }
  | { kind: 'replace'; file: File; preview: string }
  | { kind: 'remove' }

type SaveStep = 'about' | 'category' | 'image'

const KEEP: ImageDraft = { kind: 'keep' }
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
 * and focused on `section`. Not ported: preset images, image URLs.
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

  const title = publicPageTitle(profile)
  const initial = title?.initial ?? '?'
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
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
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
        <DialogHeader className="border-b ps-6 pe-12 pt-6 pb-4 text-start">
          <DialogTitle className="flex items-center gap-2">
            <UserIcon aria-hidden className="size-4 text-primary" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(save)(event)}
            noValidate
            aria-busy={saving}
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* The body scrolls between the pinned header and footer. A div,
                not the fieldset: a fieldset is no dependable scroll box. */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
              <fieldset disabled={saving} className="grid min-w-0 gap-6">
                <ImageSection
                  label={t('cover.label')}
                  hint={t('imageHint')}
                  problem={imageProblem[COVER]}
                  pickLabel={coverShown ? t('change') : t('upload')}
                  removeLabel={coverShown ? t('remove') : null}
                  pickRef={coverTarget}
                  onPick={(event) => pickImage(COVER, event)}
                  onRemove={() => removeImage(COVER)}
                  preview={
                    coverShown ? (
                      <Image
                        src={coverShown}
                        alt={t('cover.previewAlt')}
                        width={480}
                        height={120}
                        unoptimized
                        className="h-24 w-full rounded-md border object-cover"
                      />
                    ) : (
                      <div
                        aria-hidden
                        className="flex h-24 w-full items-center justify-center rounded-md border border-dashed bg-cover-mix text-primary-foreground"
                      >
                        <ImageIcon className="size-5" />
                      </div>
                    )
                  }
                />

                <ImageSection
                  label={t('avatar.label')}
                  hint={t('imageHint')}
                  problem={imageProblem[AVATAR]}
                  pickLabel={avatarShown ? t('change') : t('upload')}
                  removeLabel={avatarShown ? t('remove') : null}
                  pickRef={avatarTarget}
                  onPick={(event) => pickImage(AVATAR, event)}
                  onRemove={() => removeImage(AVATAR)}
                  preview={
                    <Avatar className="size-16 shrink-0 rounded-md border">
                      {avatarShown ? (
                        <AvatarImage
                          src={avatarShown}
                          alt={t('avatar.previewAlt')}
                        />
                      ) : null}
                      <AvatarFallback className="rounded-md text-subtitle font-bold">
                        {initial}
                      </AvatarFallback>
                    </Avatar>
                  }
                  inline
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="pageName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('pageName.label')}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            ref={(element) => {
                              field.ref(element)
                              topTarget.current = element
                            }}
                            autoComplete="off"
                            placeholder={t('pageName.placeholder')}
                          />
                        </FormControl>
                        <FormDescription>
                          {t('pageName.hint', {
                            min: PAGE_NAME_MIN,
                            max: PAGE_NAME_MAX,
                          })}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        {categories.length === 0 ? (
                          // Nothing to pick: a heading, not a label for nothing.
                          <>
                            <p className="text-label font-medium text-foreground">
                              {t('category.label')}
                            </p>
                            <p className="text-label text-muted-foreground">
                              {t('category.unavailable')}
                            </p>
                          </>
                        ) : (
                          <>
                            <FormLabel>{t('category.label')}</FormLabel>
                            <Select
                              name={field.name}
                              value={field.value}
                              onValueChange={field.onChange}
                              disabled={saving}
                            >
                              <FormControl>
                                <SelectTrigger ref={field.ref}>
                                  <SelectValue
                                    placeholder={t('category.placeholder')}
                                  />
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
                    <FormItem>
                      <FormLabel>{t('bio.label')}</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={2} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="aboutText"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('aboutText.label')}</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          ref={(element) => {
                            field.ref(element)
                            aboutTarget.current = element
                          }}
                          rows={5}
                        />
                      </FormControl>
                      <FormDescription>
                        {t('aboutText.hint', { max: ABOUT_TEXT_MAX })}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-3 border-t pt-5">
                  <h3 className="text-body-sm font-bold text-foreground">
                    {t('links.title')}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {ABOUT_LINK_FIELDS.map(([name, kind]) => (
                      <FormField
                        key={name}
                        control={form.control}
                        name={name}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{tLinks(kind)}</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                type="url"
                                dir="ltr"
                                inputMode="url"
                                autoComplete="off"
                                placeholder={t(`links.placeholder.${kind}`)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="showPublicStats"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 rounded-md border bg-muted/50 p-3">
                      <div className="grid gap-1">
                        <FormLabel>{t('stats.label')}</FormLabel>
                        <FormDescription>{t('stats.hint')}</FormDescription>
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
              </fieldset>
            </div>

            <DialogFooter className="gap-2 border-t px-6 py-4">
              {failure ? (
                <FormAlert
                  failure={failure}
                  className="me-auto min-w-0 self-center"
                />
              ) : null}
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={onClose}
              >
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <LoaderCircleIcon
                    aria-hidden
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : null}
                {saving ? t('saving') : t('save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

/** One image: its preview, upload (or change) and remove, staged until save. */
function ImageSection({
  label,
  hint,
  problem,
  pickLabel,
  removeLabel,
  pickRef,
  onPick,
  onRemove,
  preview,
  inline = false,
}: {
  label: string
  hint: string
  problem: 'type' | 'size' | undefined
  pickLabel: string
  /** `null` when there is no image to remove. */
  removeLabel: string | null
  pickRef: Ref<HTMLButtonElement>
  onPick: (event: ChangeEvent<HTMLInputElement>) => void
  onRemove: () => void
  preview: ReactNode
  /** The preview beside the buttons (the avatar) rather than above them. */
  inline?: boolean
}) {
  const t = useTranslations('creatorPage.editProfile')
  const input = useRef<HTMLInputElement | null>(null)
  // The buttons say what they do; the heading says which image.
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <h3 id={headingId} className="text-label font-semibold text-foreground">
        {label}
      </h3>
      <div className={inline ? 'flex items-center gap-4' : 'grid gap-3'}>
        {preview}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept={PROFILE_IMAGE_TYPES.join(',')}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={onPick}
          />
          <Button
            ref={pickRef}
            aria-describedby={headingId}
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => input.current?.click()}
          >
            <CameraIcon aria-hidden />
            {pickLabel}
          </Button>
          {removeLabel ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={onRemove}
              aria-describedby={headingId}
            >
              {removeLabel}
            </Button>
          ) : null}
        </div>
      </div>
      <p
        className={
          problem
            ? 'text-label text-destructive'
            : 'text-label text-muted-foreground'
        }
        role={problem ? 'alert' : undefined}
      >
        {problem === 'type'
          ? t('errors.imageType')
          : problem === 'size'
            ? t('errors.imageTooLarge')
            : hint}
      </p>
    </section>
  )
}

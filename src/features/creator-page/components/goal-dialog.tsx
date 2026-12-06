'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckIcon,
  LoaderCircleIcon,
  TargetIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { type ChangeEvent, useEffect, useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { FormAlert, type FormFailure } from '@/components/common/form-alert'
import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  useDeleteGoalMutation,
  useSaveGoalImageMutation,
  useSaveGoalMutation,
} from '@/features/creator-page/api/goal-hooks'
import {
  GOAL_IMAGE_PRESETS,
  GOAL_PRESET_HEIGHT,
  GOAL_PRESET_WIDTH,
  type GoalImagePreset,
  goalPresetFile,
  goalPresetSrc,
} from '@/features/creator-page/lib/goal-presets'
import {
  PROFILE_IMAGE_TYPES,
  profileImageProblem,
} from '@/features/creator-page/lib/profile-image'
import {
  GOAL_AMOUNT_MAX,
  GOAL_DESCRIPTION_MAX,
  GOAL_TITLE_MAX,
  createGoalFormSchema,
  goalFormValues,
  goalPayloadFromForm,
  type GoalFormValues,
} from '@/features/creator-page/schemas/goal'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'
import { digitsOnly } from '@/lib/digits'
import { ApiError, apiErrorDetail } from '@/lib/api/errors'
import { cn } from '@/lib/utils'

/** The prototype's field label: 12px, semibold (`GoalModal` :180). */
const FIELD_LABEL = 'text-label font-semibold text-ink-800 dark:text-ink-200'

/** Digits an amount field keeps: 2,000,000,000 has ten. */
const AMOUNT_DIGITS = String(GOAL_AMOUNT_MAX).length

/** A goal idea the form can start from (title and text in the viewer's language). */
export type GoalIdea = {
  title: string
  description: string
  image: GoalImagePreset
}

/** What happens to the goal's image on save. */
type ImageDraft =
  | { kind: 'keep' }
  | { kind: 'preset'; preset: GoalImagePreset }
  | { kind: 'file'; file: File; preview: string }
  | { kind: 'remove' }

const KEEP: ImageDraft = { kind: 'keep' }

/** The message key for a failed save or delete. */
function errorKey(error: unknown, fallback: 'failed' | 'deleteFailed') {
  if (!(error instanceof ApiError)) return fallback
  if (error.code === 'USER_ALIAS_REQUIRED') return 'noPage'
  if (error.status === 401) return 'sessionExpired'
  if (error.status === 400) return 'invalid'
  return fallback
}

/** The message key for a failed image upload or removal. */
function imageErrorKey(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'USER_ALIAS_REQUIRED') return 'noPage'
    if (error.status === 401) return 'sessionExpired'
    if (error.status === 413) return 'imageTooLarge'
    if (error.status === 415) return 'imageType'
  }
  return 'imageFailed'
}

/**
 * Create or edit the page's goal (FQ-38; presentation `GoalModal` @
 * af4966f) on the dialog primitive, as `PUT /user/goal` takes it: title,
 * description, target and raised amounts (digits only, integer Toman), and
 * the visible switch; delete asks twice, inline. The image (BE-USER-11) is
 * one of four presets or the creator's own file, staged until save: the goal
 * is saved first (`PUT /user/goal`; the image needs a goal), then the image
 * is uploaded or removed (`POST`/`DELETE /user/goal/image`) if it changed. A
 * preset is uploaded as a file. If the image fails after the goal saved, the
 * dialog says so and keeps the image staged. Mount it with a fresh `key` per
 * opening: its form starts from the goal it was opened for. Laid out as the
 * prototype's modal (FE-PAGE-08): one title for create and edit, the footer
 * at the end of the scrolling form. Not ported: the image URL field (the
 * contract uploads a file, picked from the header link), the category (no
 * contract, FQ-40), the sample title and text (mock data), confetti (FQ-10).
 *
 * `idea` is the dashboard's goal idea (presentation `DashboardView` :694-737,
 * `GoalModal` `initialPreset` :82-89 @ af4966f): the form starts as a new
 * goal with the idea's title, description and preset image staged, and
 * saving writes the whole goal even when nothing was typed.
 */
export function GoalDialog({
  viewerId,
  goal,
  idea = null,
  open,
  onClose,
}: {
  viewerId: number
  /** The goal being edited; `null` creates one. */
  goal: CreatorGoal | null
  /** Starts the form from a goal idea instead of `goal`'s values. */
  idea?: GoalIdea | null
  open: boolean
  onClose: () => void
}) {
  const t = useTranslations('creatorPage.goal.dialog')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const save = useSaveGoalMutation(viewerId)
  const saveImage = useSaveGoalImageMutation(viewerId)
  const remove = useDeleteGoalMutation(viewerId)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [failure, setFailure] = useState<FormFailure | null>(null)
  const [image, setImage] = useState<ImageDraft>(
    idea ? { kind: 'preset', preset: idea.image } : KEEP
  )
  const [imageProblem, setImageProblem] = useState<'type' | 'size' | null>(null)
  const [saving, setSaving] = useState(false)
  // `saving` reaches the form only after a render; this stops a second
  // submit in the same tick.
  const inFlight = useRef(false)
  const fileInput = useRef<HTMLInputElement | null>(null)
  const imageHeadingId = useId()
  const pending = saving || remove.isPending

  // A picked file's preview URL lives as long as it is staged.
  const filePreview = image.kind === 'file' ? image.preview : null
  useEffect(
    () => () => {
      if (filePreview) URL.revokeObjectURL(filePreview)
    },
    [filePreview]
  )

  const form = useForm<GoalFormValues>({
    resolver: zodResolver(
      createGoalFormSchema({
        titleRequired: t('validation.titleRequired'),
        titleLength: t('validation.titleLength', { max: GOAL_TITLE_MAX }),
        descriptionLength: t('validation.descriptionLength', {
          max: GOAL_DESCRIPTION_MAX,
        }),
        targetRequired: t('validation.targetRequired'),
        targetRange: t('validation.targetRange', {
          max: formatMoney(GOAL_AMOUNT_MAX),
        }),
        raisedRange: t('validation.raisedRange', {
          max: formatMoney(GOAL_AMOUNT_MAX),
        }),
      })
    ),
    defaultValues: idea
      ? {
          ...goalFormValues(null),
          title: idea.title,
          description: idea.description,
        }
      : goalFormValues(goal),
  })
  // Read while rendering, so the form tracks it.
  const { isDirty } = form.formState

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // The same file can be picked again after a refusal.
    event.target.value = ''
    if (!file) return
    const problem = profileImageProblem(file)
    setImageProblem(problem)
    if (problem) return
    setImage({ kind: 'file', file, preview: URL.createObjectURL(file) })
  }

  function pickPreset(preset: GoalImagePreset) {
    setImageProblem(null)
    setImage({ kind: 'preset', preset })
  }

  function removeImage() {
    setImageProblem(null)
    // Removing a staged pick is an undo (the current image shows again, and
    // can be removed in turn); otherwise the current image goes on save.
    const staged = image.kind === 'file' || image.kind === 'preset'
    setImage(staged || !goal?.imageUrl ? KEEP : { kind: 'remove' })
  }

  async function saveGoal(values: GoalFormValues) {
    if (inFlight.current || remove.isPending) return
    inFlight.current = true
    setSaving(true)
    setFailure(null)
    let goalSaved = false
    try {
      // The image needs a saved goal; an edit that only changes the image
      // leaves the goal as it is. An idea replaces the goal's text, so it
      // is always written.
      if (goal === null || idea !== null || isDirty || image.kind === 'keep') {
        await save.mutateAsync(goalPayloadFromForm(values))
        goalSaved = true
      }
    } catch (error) {
      setFailure({
        message: t(`errors.${errorKey(error, 'failed')}`),
        detail: apiErrorDetail(error),
      })
      inFlight.current = false
      setSaving(false)
      return
    }
    try {
      if (image.kind !== 'keep') {
        const file =
          image.kind === 'file'
            ? image.file
            : image.kind === 'preset'
              ? await goalPresetFile(image.preset)
              : null
        await saveImage.mutateAsync(file)
        setImage(KEEP)
      }
      toast.success(t('saved'))
      onClose()
    } catch (error) {
      // The goal saved before the image failed stays saved: say so. The
      // image stays staged, so saving again retries it.
      if (goalSaved) toast.success(t('partlySaved'))
      setFailure({
        message: t(`errors.${imageErrorKey(error)}`),
        detail: apiErrorDetail(error),
      })
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  function deleteGoal() {
    if (pending) return
    setFailure(null)
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(t('deleted'))
        onClose()
      },
      onError: (error) => {
        setConfirmDelete(false)
        setFailure({
          message: t(`errors.${errorKey(error, 'deleteFailed')}`),
          detail: apiErrorDetail(error),
        })
      },
    })
  }

  const shownImage =
    image.kind === 'file'
      ? image.preview
      : image.kind === 'preset'
        ? goalPresetSrc(image.preset)
        : image.kind === 'remove'
          ? null
          : (goal?.imageUrl ?? null)

  /** The digits as typed, shown grouped in the active locale. */
  const shown = (digits: string) =>
    digits === '' ? '' : format.number(Number(digits))

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose()
      }}
    >
      <DialogContent
        closeLabel={tCommon('close')}
        showCloseButton={false}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-2xl bg-card p-0 shadow-2xl sm:max-w-lg dark:bg-ink-900"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b px-6 py-4 text-start">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-tile bg-primary/10 text-primary dark:bg-brand-400/10 dark:text-brand-300">
              <TargetIcon aria-hidden className="size-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-subtitle font-bold">
                {t('title')}
              </DialogTitle>
              <DialogDescription className="text-label text-muted-foreground">
                {t('subtitle')}
              </DialogDescription>
            </div>
          </div>
          <DialogClose
            disabled={pending}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none"
          >
            <XIcon aria-hidden className="size-4" />
            <span className="sr-only">{tCommon('close')}</span>
          </DialogClose>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(saveGoal)(event)}
            noValidate
            aria-busy={pending}
            // The form scrolls, its footer last, as designed (`GoalModal` :149).
            className="min-h-0 flex-1 scrollbar-thin overflow-y-auto overscroll-contain p-6"
          >
            <fieldset disabled={pending} className="grid min-w-0 gap-4">
              <FormField
                control={form.control}
                name="isVisible"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4 rounded-tile border border-ink-900/6 bg-muted p-3.5 dark:border-white/6 dark:bg-ink-800/60">
                    <div className="grid gap-0.5">
                      <FormLabel className="text-label font-semibold">
                        {t('visibleLabel')}
                      </FormLabel>
                      <FormDescription className="text-caption">
                        {t('visibleHint')}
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

              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="gap-1.5">
                    <FormLabel className={FIELD_LABEL}>
                      {t('titleLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="off"
                        maxLength={GOAL_TITLE_MAX}
                        placeholder={t('titlePlaceholder')}
                        className="h-11 rounded-tile px-3.5 text-body font-semibold md:text-body"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-3.5 sm:grid-cols-2">
                {(['targetAmount', 'raisedAmount'] as const).map((name) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem className="gap-1.5">
                        <FormLabel className={FIELD_LABEL}>
                          {t(
                            name === 'targetAmount'
                              ? 'targetLabel'
                              : 'raisedLabel'
                          )}
                        </FormLabel>
                        <FormControl>
                          <Input
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={shown(field.value)}
                            onChange={(event) =>
                              field.onChange(
                                digitsOnly(event.target.value, AMOUNT_DIGITS)
                              )
                            }
                            inputMode="numeric"
                            autoComplete="off"
                            // Typing direction follows the page (FE-I18N-02,
                            // owner 2026-11-22), not the prototype's `ltr`.
                            className="numeric h-11 px-3.5 text-start text-body font-bold md:text-body"
                          />
                        </FormControl>
                        {/* The amount, through the one money helper (the
                            prototype spells it in words). */}
                        {field.value !== '' && Number(field.value) > 0 ? (
                          <p className="text-caption font-medium text-brand-700 dark:text-brand-300">
                            {formatMoney(Number(field.value))}
                          </p>
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>

              {/* `GoalModal` :268-310. The URL field is not in the contract:
                  the creator's own file is uploaded instead (BE-USER-11),
                  from the header link, as the edit-profile dialog does. */}
              <section aria-labelledby={imageHeadingId} className="grid">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <h3 id={imageHeadingId} className={FIELD_LABEL}>
                    {t('image.label')}
                  </h3>
                  <input
                    ref={fileInput}
                    type="file"
                    accept={PROFILE_IMAGE_TYPES.join(',')}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden
                    onChange={pickFile}
                  />
                  <button
                    type="button"
                    aria-describedby={imageHeadingId}
                    onClick={() => fileInput.current?.click()}
                    className="rounded-sm text-label font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {t('image.upload')}
                  </button>
                </div>
                <div
                  role="group"
                  aria-label={t('image.presets')}
                  className="mb-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {GOAL_IMAGE_PRESETS.map((preset) => {
                    const selected =
                      image.kind === 'preset' && image.preset === preset
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => pickPreset(preset)}
                        className={cn(
                          'relative h-20 overflow-hidden rounded-tile border-2 transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none motion-reduce:transition-none',
                          selected
                            ? 'border-primary ring-2 ring-primary/30'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        )}
                      >
                        <Image
                          src={goalPresetSrc(preset)}
                          alt=""
                          width={GOAL_PRESET_WIDTH}
                          height={GOAL_PRESET_HEIGHT}
                          unoptimized
                          className="size-full object-cover"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1 py-0.5 text-center text-micro font-semibold text-white">
                          {t(`image.preset.${preset}`)}
                        </span>
                        {selected ? (
                          <span
                            aria-hidden
                            className="absolute start-1 top-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
                          >
                            <CheckIcon className="size-2.5" strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
                {/* Where the prototype's URL field is: the goal's current or
                    uploaded image, when it is not a preset being picked. */}
                {shownImage && image.kind !== 'preset' ? (
                  <div className="flex h-9 items-center gap-2 rounded-md border border-input px-1">
                    <Image
                      src={shownImage}
                      alt={t('image.previewAlt')}
                      width={GOAL_PRESET_WIDTH}
                      height={GOAL_PRESET_HEIGHT}
                      unoptimized
                      className="h-7 w-12 rounded-sm object-cover"
                    />
                    <span className="flex-1" />
                    <button
                      type="button"
                      aria-label={t('image.remove')}
                      title={t('image.remove')}
                      onClick={removeImage}
                      className="flex size-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <XIcon aria-hidden className="size-4" />
                    </button>
                  </div>
                ) : null}
                {imageProblem ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-label text-destructive"
                  >
                    {imageProblem === 'type'
                      ? t('errors.imageType')
                      : t('errors.imageTooLarge')}
                  </p>
                ) : null}
              </section>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="gap-1.5">
                    <FormLabel className={FIELD_LABEL}>
                      {t('descriptionLabel')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={3}
                        maxLength={GOAL_DESCRIPTION_MAX}
                        placeholder={t('descriptionPlaceholder')}
                        className="field-sizing-fixed resize-none rounded-tile p-3 text-label leading-relaxed md:text-label"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </fieldset>

            {failure ? <FormAlert failure={failure} className="mt-4" /> : null}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t pt-2">
              <div>
                {goal ? (
                  confirmDelete ? (
                    <div
                      role="group"
                      aria-label={t('confirmPrompt')}
                      className="flex items-center gap-1.5"
                    >
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="px-3"
                        disabled={pending}
                        onClick={deleteGoal}
                      >
                        {remove.isPending ? t('deleting') : t('confirmDelete')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => setConfirmDelete(false)}
                      >
                        {t('keep')}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1 text-destructive hover:bg-danger-subtle hover:text-destructive [&_svg]:size-3.5"
                      disabled={pending}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2Icon aria-hidden />
                      {t('delete')}
                    </Button>
                  )
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={onClose}
                >
                  {t('cancel')}
                </Button>
                <Button
                  type="submit"
                  className="px-6 font-semibold shadow-xs"
                  disabled={pending}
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
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

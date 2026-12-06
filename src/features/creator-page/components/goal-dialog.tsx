'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  CameraIcon,
  CheckIcon,
  LoaderCircleIcon,
  TargetIcon,
  Trash2Icon,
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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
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

/** Digits an amount field keeps: 2,000,000,000 has ten. */
const AMOUNT_DIGITS = String(GOAL_AMOUNT_MAX).length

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
 * opening: its form starts from the goal it was opened for. Not ported: the
 * image URL field, the category, the prototype's sample title and text,
 * confetti.
 */
export function GoalDialog({
  viewerId,
  goal,
  open,
  onClose,
}: {
  viewerId: number
  /** The goal being edited; `null` creates one. */
  goal: CreatorGoal | null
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
  const [image, setImage] = useState<ImageDraft>(KEEP)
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
    defaultValues: goalFormValues(goal),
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
      // leaves the goal as it is.
      if (goal === null || isDirty || image.kind === 'keep') {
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
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogHeader className="flex-row items-center gap-3 border-b ps-6 pe-12 pt-6 pb-4 text-start">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <TargetIcon aria-hidden className="size-5" />
          </span>
          <div className="grid min-w-0 gap-1">
            <DialogTitle>
              {goal ? t('editTitle') : t('createTitle')}
            </DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(saveGoal)(event)}
            noValidate
            aria-busy={pending}
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* The body scrolls between the pinned header and footer. */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
              <fieldset disabled={pending} className="grid min-w-0 gap-4">
                <FormField
                  control={form.control}
                  name="isVisible"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 rounded-md border bg-muted/50 p-3">
                      <div className="grid gap-1">
                        <FormLabel>{t('visibleLabel')}</FormLabel>
                        <FormDescription>{t('visibleHint')}</FormDescription>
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
                    <FormItem>
                      <FormLabel>{t('titleLabel')}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          autoComplete="off"
                          maxLength={GOAL_TITLE_MAX}
                          placeholder={t('titlePlaceholder')}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  {(['targetAmount', 'raisedAmount'] as const).map((name) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {t(
                              name === 'targetAmount'
                                ? 'targetLabel'
                                : 'raisedLabel'
                            )}
                          </FormLabel>
                          {/* The page's direction, with the unit beside the
                              digits rather than over them. */}
                          <InputGroup>
                            <FormControl>
                              <InputGroupInput
                                name={field.name}
                                ref={field.ref}
                                onBlur={field.onBlur}
                                value={shown(field.value)}
                                onChange={(event) =>
                                  field.onChange(
                                    digitsOnly(
                                      event.target.value,
                                      AMOUNT_DIGITS
                                    )
                                  )
                                }
                                inputMode="numeric"
                                autoComplete="off"
                                className="numeric font-semibold"
                              />
                            </FormControl>
                            <InputGroupAddon align="inline-end" aria-hidden>
                              {t('unit')}
                            </InputGroupAddon>
                          </InputGroup>
                          {name === 'raisedAmount' ? (
                            <FormDescription>{t('raisedHint')}</FormDescription>
                          ) : null}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>

                {/* Presentation `GoalModal` :268-310, without the URL
                    field: a preset or the creator's own file. */}
                <section
                  aria-labelledby={imageHeadingId}
                  className="grid gap-2.5"
                >
                  <h3
                    id={imageHeadingId}
                    className="text-label font-medium text-foreground"
                  >
                    {t('image.label')}{' '}
                    <span className="font-normal text-muted-foreground">
                      {t('image.optional')}
                    </span>
                  </h3>
                  {shownImage ? (
                    // Uploads come from the bucket host, which is not in
                    // `images.remotePatterns`; served as is.
                    <Image
                      src={shownImage}
                      alt={t('image.previewAlt')}
                      width={GOAL_PRESET_WIDTH}
                      height={GOAL_PRESET_HEIGHT}
                      unoptimized
                      className="h-32 w-full rounded-md border object-cover"
                    />
                  ) : null}
                  <div
                    role="group"
                    aria-label={t('image.presets')}
                    className="grid grid-cols-2 gap-2 sm:grid-cols-4"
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
                            'relative h-20 overflow-hidden rounded-md border-2 transition-[opacity,border-color] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none motion-reduce:transition-none',
                            selected
                              ? 'border-primary ring-2 ring-primary/30'
                              : 'border-transparent opacity-80 hover:opacity-100'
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
                          <span className="absolute inset-x-0 bottom-0 bg-ink-900/70 px-1 py-0.5 text-center text-caption font-semibold text-white">
                            {t(`image.preset.${preset}`)}
                          </span>
                          {selected ? (
                            <span
                              aria-hidden
                              className="absolute start-1 top-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
                            >
                              <CheckIcon className="size-3" />
                            </span>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInput}
                      type="file"
                      accept={PROFILE_IMAGE_TYPES.join(',')}
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden
                      onChange={pickFile}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      aria-describedby={imageHeadingId}
                      onClick={() => fileInput.current?.click()}
                    >
                      <CameraIcon aria-hidden />
                      {image.kind === 'file'
                        ? t('image.change')
                        : t('image.upload')}
                    </Button>
                    {shownImage ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        aria-describedby={imageHeadingId}
                        onClick={removeImage}
                      >
                        {t('image.remove')}
                      </Button>
                    ) : null}
                  </div>
                  <p
                    className={
                      imageProblem
                        ? 'text-label text-destructive'
                        : 'text-label text-muted-foreground'
                    }
                    role={imageProblem ? 'alert' : undefined}
                  >
                    {imageProblem === 'type'
                      ? t('errors.imageType')
                      : imageProblem === 'size'
                        ? t('errors.imageTooLarge')
                        : t('image.hint')}
                  </p>
                </section>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('descriptionLabel')}{' '}
                        <span className="font-normal text-muted-foreground">
                          {t('optional')}
                        </span>
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={3}
                          maxLength={GOAL_DESCRIPTION_MAX}
                          placeholder={t('descriptionPlaceholder')}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </fieldset>
            </div>

            <div className="grid gap-3 border-t px-6 py-4">
              {failure ? <FormAlert failure={failure} /> : null}
              <DialogFooter className="gap-2 sm:items-center sm:justify-between">
                {goal ? (
                  confirmDelete ? (
                    <div
                      role="group"
                      aria-label={t('confirmPrompt')}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="text-label font-medium text-foreground">
                        {t('confirmPrompt')}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={pending}
                        onClick={deleteGoal}
                      >
                        {remove.isPending ? t('deleting') : t('confirmDelete')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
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
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={pending}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2Icon aria-hidden />
                      {t('delete')}
                    </Button>
                  )
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={onClose}
                  >
                    {t('cancel')}
                  </Button>
                  <Button type="submit" disabled={pending}>
                    {saving ? (
                      <LoaderCircleIcon
                        aria-hidden
                        className="animate-spin motion-reduce:animate-none"
                      />
                    ) : null}
                    {saving ? t('saving') : t('save')}
                  </Button>
                </div>
              </DialogFooter>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

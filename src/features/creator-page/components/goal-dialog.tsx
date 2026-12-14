'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { LockIcon, TargetIcon, Trash2Icon } from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { type ControllerRenderProps, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { FormAlert, type FormFailure } from '@/components/common/form-alert'
import { useFormatMoney } from '@/components/common/money'
import { GalleryIcon } from '@/components/icons/app-icons'
import { AppDialog } from '@/components/ui/app-dialog'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  useDeleteGoalMutation,
  useGoalStatusMutation,
  useSaveGoalImageMutation,
  useSaveGoalMutation,
} from '@/features/creator-page/api/goal-hooks'
import {
  PROFILE_IMAGE_TYPES,
  profileImageProblem,
} from '@/features/creator-page/lib/profile-image'
import {
  GOAL_AMOUNT_MAX,
  GOAL_DESCRIPTION_MAX,
  GOAL_TARGET_MIN,
  GOAL_TARGET_TOO_LOW_CODE,
  GOAL_TITLE_MAX,
  createGoalFormSchema,
  goalFormValues,
  goalPayloadFromForm,
  type GoalFormValues,
} from '@/features/creator-page/schemas/goal'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'
import { digitsOnly } from '@/lib/digits'
import { ApiError, apiErrorDetail } from '@/lib/api/errors'

/** The design's field label: 12.5px, semibold (`GoalModal` :207, :253). */
const FIELD_LABEL = 'block text-label font-semibold text-foreground'

/** Digits an amount field keeps: 2,000,000,000 has ten. */
const AMOUNT_DIGITS = String(GOAL_AMOUNT_MAX).length

/** What happens to the goal's image on save. */
type ImageDraft =
  | { kind: 'keep' }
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
 * Create or edit the page's goal (FQ-38, FQ-48; presentation `GoalModal` @
 * cfc9734) on the design's dialog shell, as `PUT /user/goal` takes it: the
 * image first (upload only, optional), then title, description, the target
 * (digits only, integer Toman, at least `GOAL_TARGET_MIN`) beside the
 * collected amount; delete asks twice,
 * inline in the footer. Saving shows the goal to visitors («ذخیره و
 * فعال‌سازی», FQ-48): there is no visibility switch. The image (BE-USER-11)
 * is staged until save: the goal is saved first (the image needs a goal),
 * then the image is uploaded or removed (`POST`/`DELETE
 * /user/goals/:id/image`) if it changed. If the image fails after the goal saved,
 * the dialog says so and keeps the image staged. A target under the minimum
 * is refused before sending, and the API's `USER_GOAL_TARGET_TOO_LOW`
 * (BE-USER-13) lands on the same field. Mount it with a fresh `key` per
 * opening: its form starts from the goal it was opened for.
 *
 * The collected amount is typed by the creator when editing (FQ-38; the design
 * draws it read-only, and it still is when creating, sent as 0): a save with
 * it at or over the target completes the goal. The remaining amount is the
 * back-end's `remainingToman`, shown while both amounts are unchanged. Once saved, the goal is edited and its image sent by
 * id (BE-USER-14), so a save that completes it loses nothing.
 *
 * Not ported: the sample title and text (mock data), confetti (FQ-10), the toast on a
 * refused form (field errors instead), the «computed from support» tooltip
 * (nothing computes the amount).
 */
export function GoalDialog({
  viewerId,
  goal,
  open,
  onClose,
  asHistory = false,
}: {
  viewerId: number
  /** The goal being edited; `null` creates one. */
  goal: CreatorGoal | null
  open: boolean
  onClose: () => void
  /**
   * The reports page: a new goal is added beside the current one, and delete
   * cancels this goal (offered while it is active, the only step the back-end
   * allows from the history).
   */
  asHistory?: boolean
}) {
  const t = useTranslations('creatorPage.goal.dialog')
  const tCommon = useTranslations('common')
  const formatMoney = useFormatMoney()
  const save = useSaveGoalMutation(viewerId)
  const saveImage = useSaveGoalImageMutation(viewerId)
  const removeCurrent = useDeleteGoalMutation(viewerId)
  const setStatus = useGoalStatusMutation(viewerId)
  // What this dialog has saved: a retry after a failed image edits that goal
  // by id, even once it is completed and no longer the current one.
  const [savedGoal, setSavedGoal] = useState<CreatorGoal | null>(null)
  const current = savedGoal ?? goal
  const removing = removeCurrent.isPending || setStatus.isPending
  // `DELETE /user/goal` cancels whatever is current, so a goal that is no
  // longer current (just completed) offers no delete.
  const canDelete =
    current?.status === 'active' || (!asHistory && current?.status === 'paused')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [failure, setFailure] = useState<FormFailure | null>(null)
  const [image, setImage] = useState<ImageDraft>(KEEP)
  const [imageProblem, setImageProblem] = useState<'type' | 'size' | null>(null)
  const [saving, setSaving] = useState(false)
  // `saving` reaches the form only after a render; this stops a second
  // submit in the same tick.
  const inFlight = useRef(false)
  const fileInput = useRef<HTMLInputElement | null>(null)
  const pending = saving || removing

  // A picked file's preview URL lives as long as it is staged.
  const filePreview = image.kind === 'file' ? image.preview : null
  useEffect(
    () => () => {
      if (filePreview) URL.revokeObjectURL(filePreview)
    },
    [filePreview]
  )

  const targetTooLow = t('validation.targetTooLow', {
    min: formatMoney(GOAL_TARGET_MIN),
  })
  const form = useForm<GoalFormValues>({
    resolver: zodResolver(
      createGoalFormSchema({
        titleRequired: t('validation.titleRequired'),
        titleLength: t('validation.titleLength', { max: GOAL_TITLE_MAX }),
        descriptionLength: t('validation.descriptionLength', {
          max: GOAL_DESCRIPTION_MAX,
        }),
        targetRequired: t('validation.targetRequired'),
        targetTooLow,
        targetRange: t('validation.targetRange', {
          max: formatMoney(GOAL_AMOUNT_MAX),
        }),
        raisedRange: t('validation.raisedRange', {
          max: formatMoney(GOAL_AMOUNT_MAX),
        }),
      })
    ),
    // Saving always shows the goal to visitors (FQ-48).
    defaultValues: { ...goalFormValues(goal), isVisible: true },
  })
  // Read while rendering, so the form tracks it.
  const { isDirty } = form.formState
  const targetDigits = useWatch({ control: form.control, name: 'targetAmount' })
  const raisedDigits = useWatch({ control: form.control, name: 'raisedAmount' })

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

  function removeImage() {
    setImageProblem(null)
    // Removing a staged pick is an undo (the current image shows again, and
    // can be removed in turn); otherwise the current image goes on save.
    setImage(
      image.kind === 'file' || !current?.imageUrl ? KEEP : { kind: 'remove' }
    )
  }

  async function saveGoal(values: GoalFormValues) {
    if (inFlight.current || removing) return
    inFlight.current = true
    setSaving(true)
    setFailure(null)
    let goalSaved = false
    let imageTarget: number
    try {
      // The image needs a saved goal; an edit that only changes the image
      // leaves the goal as it is, unless the goal is still hidden.
      let target = current
      if (
        target === null ||
        !target.isVisible ||
        isDirty ||
        image.kind === 'keep'
      ) {
        target = await save.mutateAsync({
          id: target?.id ?? null,
          asHistory,
          payload: goalPayloadFromForm(values),
        })
        setSavedGoal(target)
        goalSaved = true
      }
      imageTarget = target.id
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === GOAL_TARGET_TOO_LOW_CODE
      ) {
        // BE-USER-13: the minimum is the target field's to show.
        form.setError('targetAmount', { message: targetTooLow })
      } else {
        setFailure({
          message: t(`errors.${errorKey(error, 'failed')}`),
          detail: apiErrorDetail(error),
        })
      }
      inFlight.current = false
      setSaving(false)
      return
    }
    try {
      if (image.kind !== 'keep') {
        await saveImage.mutateAsync({
          id: imageTarget,
          file: image.kind === 'file' ? image.file : null,
        })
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
    if (pending || current === null) return
    setFailure(null)
    const handlers = {
      onSuccess: () => {
        toast.success(t('deleted'))
        onClose()
      },
      onError: (error: unknown) => {
        setConfirmDelete(false)
        setFailure({
          message: t(`errors.${errorKey(error, 'deleteFailed')}`),
          detail: apiErrorDetail(error),
        })
      },
    }
    if (asHistory) {
      setStatus.mutate({ id: current.id, status: 'canceled' }, handlers)
    } else {
      removeCurrent.mutate(undefined, handlers)
    }
  }

  const shownImage =
    image.kind === 'file'
      ? image.preview
      : image.kind === 'remove'
        ? null
        : (current?.imageUrl ?? null)

  const collected = current?.raisedAmount ?? 0
  // The back-end's remaining amount, while both amounts are the stored ones.
  const remaining =
    current &&
    targetDigits === String(current.targetAmount) &&
    raisedDigits === String(current.raisedAmount)
      ? current.remainingToman
      : 0
  // Two integers compared, nothing computed (the design's «completed» line).
  const completed =
    targetDigits !== '' && Number(raisedDigits) >= Number(targetDigits)

  return (
    <AppDialog
      open={open}
      onClose={() => {
        if (!pending) onClose()
      }}
      closeLabel={tCommon('close')}
      closeOnBackdrop={!pending}
      closeOnEscape={!pending}
      size="lg"
      title={goal ? t('titleEdit') : t('titleNew')}
      icon={<TargetIcon aria-hidden className="size-4.5" />}
      iconClassName="border-transparent bg-brand-600/10 text-brand-600 dark:bg-brand-400/10 dark:text-brand-300"
      noValidate
      onSubmit={(event) => void form.handleSubmit(saveGoal)(event)}
      footerClassName="justify-between"
      footer={
        <>
          <div>
            {canDelete ? (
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
                    {removing ? t('deleting') : t('confirmDelete')}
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
                  variant="ghost"
                  className="gap-1 border-transparent text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10 [&_svg]:size-3.5"
                  disabled={pending}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2Icon aria-hidden />
                  {t('delete')}
                </Button>
              )
            ) : null}
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={onClose}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" size="sm" className="px-5" disabled={pending}>
              {saving ? t('saving') : t('save')}
            </Button>
          </div>
        </>
      }
    >
      <Form {...form}>
        <fieldset
          disabled={pending}
          aria-busy={pending}
          className="grid min-w-0 gap-5"
        >
          {/* `GoalModal` :206-249: the image first, upload only. */}
          <div className="grid gap-2.5 border-b pb-5">
            <p className={FIELD_LABEL}>
              {t('image.label')}{' '}
              <span className="font-normal text-muted-foreground">
                {t('image.optional')}
              </span>
            </p>
            <input
              ref={fileInput}
              type="file"
              accept={PROFILE_IMAGE_TYPES.join(',')}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={pickFile}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                size="sm"
                variant="dark"
                onClick={() => fileInput.current?.click()}
              >
                <GalleryIcon className="size-4" />
                <span>
                  {shownImage ? t('image.change') : t('image.upload')}
                </span>
              </Button>
              {shownImage ? (
                <div className="flex items-center gap-2.5">
                  <Image
                    src={shownImage}
                    alt={t('image.previewAlt')}
                    width={128}
                    height={80}
                    unoptimized
                    className="h-10 w-16 rounded-md border border-ink-900/10 object-cover dark:border-white/10"
                  />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="cursor-pointer rounded-sm text-label font-semibold text-red-600 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-ring dark:text-red-400"
                  >
                    {t('image.remove')}
                  </button>
                </div>
              ) : null}
            </div>
            {imageProblem ? (
              <p role="alert" className="text-label text-destructive">
                {imageProblem === 'type'
                  ? t('errors.imageType')
                  : t('errors.imageTooLarge')}
              </p>
            ) : null}
          </div>

          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem className="gap-1.5">
                <FormLabel className={FIELD_LABEL}>{t('titleLabel')}</FormLabel>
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
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid gap-3.5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="targetAmount"
              render={({ field }) => (
                <FormItem className="gap-1.5">
                  <FormLabel className={FIELD_LABEL}>
                    {t('targetLabel')}
                  </FormLabel>
                  <AmountInput {...field} />
                  <FormMessage />
                </FormItem>
              )}
            />

            {goal ? (
              // Edit mode: the creator types the collected amount (FQ-38).
              <FormField
                control={form.control}
                name="raisedAmount"
                render={({ field }) => (
                  <FormItem className="content-start gap-1.5">
                    <FormLabel className={FIELD_LABEL}>
                      {t('raisedLabel')}
                    </FormLabel>
                    <AmountInput {...field} />
                    <FormMessage />
                    {completed ? (
                      <p className="text-caption font-medium text-success-emphasis">
                        {t('completed')}
                      </p>
                    ) : remaining > 0 ? (
                      <p className="text-caption font-medium text-muted-foreground">
                        {t('remaining', { amount: formatMoney(remaining) })}
                      </p>
                    ) : null}
                  </FormItem>
                )}
              />
            ) : (
              <div className="grid content-start gap-1.5">
                <p className={FIELD_LABEL}>{t('raisedLabel')}</p>
                <div className="flex h-11 w-full items-center justify-between gap-2 rounded-md border border-ink-900/12 bg-ink-50/80 px-3.5 text-body-sm select-none dark:border-white/12 dark:bg-white/3">
                  <LockIcon
                    aria-hidden
                    className="size-3.5 shrink-0 text-ink-400"
                  />
                  <span className="numeric-price font-bold text-ink-800 dark:text-ink-100">
                    {formatMoney(collected)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {failure ? <FormAlert failure={failure} /> : null}
        </fieldset>
      </Form>
    </AppDialog>
  )
}

/**
 * The price input of the target and collected amounts: digits only (integer
 * Toman), shown grouped, with the typed amount through the money helper
 * under it (the prototype spells it in words).
 */
function AmountInput({
  value,
  onChange,
  ...input
}: ControllerRenderProps<GoalFormValues, 'targetAmount' | 'raisedAmount'>) {
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  return (
    <>
      <FormControl>
        <Input
          {...input}
          value={value === '' ? '' : format.number(Number(value))}
          onChange={(event) =>
            onChange(digitsOnly(event.target.value, AMOUNT_DIGITS))
          }
          inputMode="numeric"
          autoComplete="off"
          // Typing direction follows the page (FE-I18N-02, owner
          // 2026-11-22), not the prototype's `ltr`.
          className="numeric-price text-start font-bold"
        />
      </FormControl>
      {value !== '' && Number(value) > 0 ? (
        <p className="text-caption font-medium text-brand-700 dark:text-brand-300">
          {formatMoney(Number(value))}
        </p>
      ) : null}
    </>
  )
}

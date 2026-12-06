'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon, TargetIcon, Trash2Icon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'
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
  useSaveGoalMutation,
} from '@/features/creator-page/api/goal-hooks'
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
import { apiErrorDetail, type ApiError } from '@/lib/api/errors'

/** Digits an amount field keeps: 2,000,000,000 has ten. */
const AMOUNT_DIGITS = String(GOAL_AMOUNT_MAX).length

/** The message key for a failed save or delete. */
function errorKey(error: ApiError, fallback: 'failed' | 'deleteFailed') {
  if (error.code === 'USER_ALIAS_REQUIRED') return 'noPage'
  if (error.status === 401) return 'sessionExpired'
  if (error.status === 400) return 'invalid'
  return fallback
}

/**
 * Create or edit the page's goal (FQ-38; presentation `GoalModal` @
 * af4966f) on the dialog primitive, as `PUT /user/goal` takes it: title,
 * description, target and raised amounts (digits only, integer Toman), and
 * the visible switch; delete asks twice, inline. Mount it with a fresh `key`
 * per opening: its form starts from the goal it was opened for. Not ported:
 * the preset images and image URL, the category, the prototype's sample
 * title and text, confetti.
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
  const remove = useDeleteGoalMutation(viewerId)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [failure, setFailure] = useState<FormFailure | null>(null)
  const pending = save.isPending || remove.isPending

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

  const submit = form.handleSubmit((values) => {
    if (pending) return
    setFailure(null)
    save.mutate(goalPayloadFromForm(values), {
      onSuccess: () => {
        toast.success(t('saved'))
        onClose()
      },
      onError: (error) =>
        setFailure({
          message: t(`errors.${errorKey(error, 'failed')}`),
          detail: apiErrorDetail(error),
        }),
    })
  })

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
            onSubmit={submit}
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

                {/* Goal image (presentation `GoalModal` image picker):
                    goes here once the back-end goal has an image field. It
                    has none today (BE-USER-09); the owner is deciding. */}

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
                    {save.isPending ? (
                      <LoaderCircleIcon
                        aria-hidden
                        className="animate-spin motion-reduce:animate-none"
                      />
                    ) : null}
                    {save.isPending ? t('saving') : t('save')}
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

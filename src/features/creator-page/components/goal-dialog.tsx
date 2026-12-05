'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon, Trash2Icon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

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
import type { ApiError } from '@/lib/api/errors'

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
  const [formError, setFormError] = useState<string | null>(null)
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
    setFormError(null)
    save.mutate(goalPayloadFromForm(values), {
      onSuccess: () => {
        toast.success(t('saved'))
        onClose()
      },
      onError: (error) =>
        setFormError(t(`errors.${errorKey(error, 'failed')}`)),
    })
  })

  function deleteGoal() {
    if (pending) return
    setFormError(null)
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(t('deleted'))
        onClose()
      },
      onError: (error) => {
        setConfirmDelete(false)
        setFormError(t(`errors.${errorKey(error, 'deleteFailed')}`))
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
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <Form {...form}>
          <form
            onSubmit={submit}
            noValidate
            aria-busy={pending}
            className="grid gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {goal ? t('editTitle') : t('createTitle')}
              </DialogTitle>
              <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>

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
                        dir="auto"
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
                        <div className="relative">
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
                              dir="ltr"
                              inputMode="numeric"
                              autoComplete="off"
                              className="numeric pe-16 text-start font-semibold"
                            />
                          </FormControl>
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-label font-medium text-muted-foreground"
                          >
                            {t('unit')}
                          </span>
                        </div>
                        {name === 'raisedAmount' ? (
                          <FormDescription>{t('raisedHint')}</FormDescription>
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>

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
                        dir="auto"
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

            {formError ? (
              <p role="alert" className="text-label text-destructive">
                {formError}
              </p>
            ) : null}

            <DialogFooter className="gap-2 sm:justify-between">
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
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

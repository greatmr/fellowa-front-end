'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Check, CreditCard } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useUpdatePaymentMethodMutation } from '@/features/payouts/api/payouts-hooks'
import {
  HOLDER_NAME_MAX,
  createPaymentSchema,
  toUpdatePaymentPayload,
  type PaymentFormValues,
} from '@/features/payouts/schemas/payouts'
import type { PaymentMethod } from '@/features/payouts/types/payouts'
import type { ApiError } from '@/lib/api/errors'
import { cn } from '@/lib/utils'

type Translate = ReturnType<typeof useTranslations<'payouts'>>

/** What a failed `PUT /user/payment` tells the creator (user `api.md`, Q-76). */
function saveErrorMessage(error: ApiError, t: Translate): string {
  if (error.status === 401) return t('sessionExpired')
  switch (error.code) {
    case 'USER_PAYOUT_OPEN':
      return t('iban.payoutOpen')
    case 'INTEGRATION_NOT_CONFIGURED':
      return t('iban.unavailable')
    case 'USER_ALIAS_REQUIRED':
      return t('iban.aliasRequired')
  }
  // A 400 from the DTO: the format the form already checks.
  if (error.status === 400) return t('iban.formatError')
  return t('iban.saveFailed')
}

/**
 * The IBAN card (presentation `renderIbanCard`, `PayoutsView.tsx:311-384`).
 * Saves through `PUT /user/payment`. Owner, FQ-44 (a)/(b): the national-id
 * field is the account holder's name (what the API stores), and there is no
 * inquiry — the button saves, and "verified" shows only when a back-office
 * process set `verifiedAt` (Q-75). The full IBAN is never shown: only the
 * back-end's masked string.
 */
export function IbanCard({
  viewerId,
  method,
  noPage = false,
}: {
  viewerId: number
  method: PaymentMethod | null
  /** The account has no page: saving needs one, so the form is disabled. */
  noPage?: boolean
}) {
  const t = useTranslations('payouts')
  const mutation = useUpdatePaymentMethodMutation(viewerId)
  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(
      createPaymentSchema({
        iban: t('iban.formatError'),
        holderRequired: t('iban.holderRequired'),
        holderLength: t('iban.holderLength', { max: HOLDER_NAME_MAX }),
      })
    ),
    defaultValues: { iban: '', holderName: method?.holderName ?? '' },
  })
  const { errors } = form.formState
  const verified = method?.verifiedAt != null
  const locked = mutation.isPending || noPage

  const submit = form.handleSubmit((values) => {
    mutation.mutate(toUpdatePaymentPayload(values), {
      onSuccess: () => {
        form.reset({ iban: '', holderName: values.holderName })
        toast.success(t('iban.savedToast'))
      },
    })
  })

  const error =
    errors.iban?.message ??
    errors.holderName?.message ??
    (mutation.error ? saveErrorMessage(mutation.error, t) : null)

  return (
    <Card className="gap-4 p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="flex size-9 items-center justify-center rounded-md border bg-muted/80 text-ink-700 dark:text-ink-200"
            aria-hidden
          >
            <CreditCard className="size-4.5" strokeWidth={1.7} />
          </div>
          <div>
            <h3 className="text-body font-semibold text-foreground">
              {t('iban.title')}
            </h3>
            <p className="text-caption text-muted-foreground">
              {t('iban.subtitle')}
            </p>
          </div>
        </div>
        {method ? (
          <Badge variant={verified ? 'money' : 'neutral'}>
            {verified ? <Check strokeWidth={2.4} aria-hidden /> : null}
            {verified ? t('iban.verified') : t('iban.saved')}
          </Badge>
        ) : null}
      </div>

      <form
        onSubmit={submit}
        noValidate
        aria-busy={mutation.isPending}
        className="contents"
      >
        <div>
          <label
            htmlFor="payout-iban"
            className="mb-1.5 block text-label font-semibold text-ink-800 dark:text-ink-200"
          >
            {t('iban.label')}
          </label>
          <Input
            id="payout-iban"
            type="text"
            dir="ltr"
            maxLength={34}
            autoComplete="off"
            placeholder={t('iban.placeholder')}
            aria-invalid={errors.iban ? true : undefined}
            aria-describedby={errors.iban ? 'payout-iban-error' : undefined}
            disabled={locked}
            className="font-mono"
            {...form.register('iban')}
          />
        </div>

        <div>
          <label
            htmlFor="payout-holder"
            className="mb-1.5 block text-label font-semibold text-ink-800 dark:text-ink-200"
          >
            {t('iban.holderLabel')}
          </label>
          <Input
            id="payout-holder"
            type="text"
            autoComplete="name"
            aria-invalid={errors.holderName ? true : undefined}
            aria-describedby={
              errors.holderName && !errors.iban
                ? 'payout-iban-error'
                : undefined
            }
            disabled={locked}
            {...form.register('holderName')}
          />
        </div>

        {noPage ? (
          <p className="rounded-md bg-muted px-3 py-2 text-label leading-5 font-medium text-muted-foreground">
            {t('iban.aliasRequired')}
          </p>
        ) : null}

        {error ? (
          <p
            id="payout-iban-error"
            role="alert"
            className="rounded-md bg-red-50 px-3 py-2 text-label leading-5 font-medium text-red-600 dark:bg-red-500/10 dark:text-red-400"
          >
            {error}
          </p>
        ) : null}

        {method ? (
          <div
            className={cn(
              'grid gap-0.5 rounded-md px-3 py-2 text-label leading-5 font-medium',
              verified
                ? 'bg-money-50 text-money-700 dark:bg-money-500/10 dark:text-money-300'
                : 'bg-muted text-muted-foreground'
            )}
          >
            <bdi dir="ltr" className="font-mono">
              IR{method.ibanNumber}
            </bdi>
            <p>
              {t.rich(verified ? 'iban.matched' : 'iban.savedAs', {
                name: method.holderName,
                strong: (chunks) => (
                  <strong className="font-semibold">{chunks}</strong>
                ),
              })}
            </p>
          </div>
        ) : null}

        <Button
          type="submit"
          variant={method ? 'dark' : 'default'}
          disabled={locked}
          className="w-full"
        >
          {mutation.isPending ? t('iban.saving') : t('iban.save')}
        </Button>
      </form>
    </Card>
  )
}

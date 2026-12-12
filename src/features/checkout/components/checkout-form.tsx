'use client'

import { Check, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { FormAlert, type FormFailure } from '@/components/common/form-alert'
import { Money } from '@/components/common/money'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useStartPlanPaymentMutation } from '@/features/checkout/api/checkout-hooks'
import { checkoutErrorKey } from '@/features/checkout/lib/checkout-error'
import { rememberCheckout } from '@/features/checkout/lib/checkout-hint'
import { apiErrorDetail } from '@/lib/api/errors'
import { publicPageTitle } from '@/lib/page-name'
import { httpUrlOrNull } from '@/lib/url'

export type CheckoutFormProps = {
  viewerId: number
  creator: {
    id: number
    alias: string | null
    pageName: string | null
    avatarUrl: string | null
    address: string | null
  }
  tier: {
    id: number
    title: string
    priceToman: number
    benefits: { id: number; title: string }[]
  }
}

/**
 * The checkout of one monthly plan (presentation `CheckoutView` :154-308 and
 * the loading state :310-324 @ cfc9734). Pay asks the API to start the
 * payment and then goes to the address it returns; nothing here says the
 * payment succeeded: the result page reads that from the server (FQ-10).
 * The amount is the plan's price as the page lists it, displayed only.
 */
export function CheckoutForm({ viewerId, creator, tier }: CheckoutFormProps) {
  const t = useTranslations('checkout')
  const start = useStartPlanPaymentMutation(viewerId)
  const [leaving, setLeaving] = useState(false)
  const title = publicPageTitle(creator)
  const avatar = httpUrlOrNull(creator.avatarUrl)

  const pay = () => {
    start.mutate(tier.id, {
      onSuccess: ({ redirectUrl }) => {
        rememberCheckout({ creatorId: creator.id, tierId: tier.id })
        setLeaving(true)
        window.location.assign(redirectUrl)
      },
    })
  }

  const connecting = start.isPending || leaving
  const failure: FormFailure | null = start.error
    ? {
        message: t(`errors.${checkoutErrorKey(start.error)}`),
        detail: apiErrorDetail(start.error),
      }
    : null

  return (
    <div className="mx-auto max-w-lg px-5 py-8">
      <div className="mb-4 flex items-center gap-2.5">
        <Avatar className="size-9">
          {avatar ? (
            <AvatarImage src={avatar} alt="" className="object-cover" />
          ) : null}
          <AvatarFallback className="text-label font-bold">
            {title?.initial ?? ''}
          </AvatarFallback>
        </Avatar>
        <div className="text-label leading-tight">
          {title ? (
            <b className="font-semibold text-foreground">
              <bdi>{title.name}</bdi>
            </b>
          ) : null}
          {creator.address ? (
            <div
              className="text-label text-muted-foreground rtl:text-end"
              dir="ltr"
            >
              {creator.address}
            </div>
          ) : null}
        </div>
      </div>

      {connecting ? (
        <div
          role="status"
          className="flex flex-col items-center gap-4 py-16 text-center"
        >
          <Loader2
            aria-hidden
            className="size-8 text-brand-500 motion-safe:animate-spin"
          />
          <p className="text-body font-semibold text-foreground">
            {t('connecting')}
          </p>
        </div>
      ) : (
        <>
          <Card className="gap-0 border-ink-900/10 p-5 dark:border-white/10">
            <p className="text-subtitle font-bold text-foreground">
              {t('itemTitle', { tier: tier.title })}
            </p>
            <ul className="mt-3.5 space-y-1.5 text-label leading-6 text-ink-700 dark:text-ink-100/75">
              {tier.benefits.map((benefit) => (
                <li key={benefit.id} className="flex items-start gap-1.5">
                  <Check
                    aria-hidden
                    className="mt-1 size-3.5 shrink-0 text-money-500"
                    strokeWidth={2.4}
                  />
                  <span>{benefit.title}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between border-t border-ink-900/10 pt-4 dark:border-white/10">
              <span className="text-body font-semibold text-foreground">
                {t('amountDue')}
              </span>
              <span className="numeric-price text-title-sm font-bold text-foreground">
                <Money amountToman={tier.priceToman} />
              </span>
            </div>
          </Card>

          <p className="mt-3 text-label leading-5 text-muted-foreground">
            {t('terms')}
          </p>

          {failure ? <FormAlert failure={failure} className="mt-3" /> : null}

          <Button size="lg" onClick={pay} className="mt-4 w-full">
            {t('pay')}
          </Button>
        </>
      )}
    </div>
  )
}

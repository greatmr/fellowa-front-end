'use client'

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldAlert,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { ErrorState } from '@/components/common/error-state'
import { Money } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  checkoutHref,
  useCheckoutHint,
} from '@/features/checkout/lib/checkout-hint'
import type { PaymentResult } from '@/features/checkout/types/checkout'
import {
  useMembershipsQuery,
  usePaymentHistoryQuery,
} from '@/features/memberships'
import { Link } from '@/i18n/navigation'
import { publicPageTitle } from '@/lib/page-name'

/**
 * `/checkout/result?result=…` (FE-PAY-01). The redirect carries only a hint
 * (back-end `paymentResultUrl`: no amount, id or token), so **success is
 * read from the server, never from the link**: the newest paid payment of
 * the account (`GET /payouts/history`) and the active membership it bought
 * (`GET /subscription/memberships`). Anything the server cannot confirm is
 * shown as "being confirmed", never as paid (FQ-10, DP-32/DP-33). The other
 * results only ever show a notice: they cannot unlock anything. Nothing
 * celebrates (FQ-10: confetti dropped).
 */
export function PaymentResultView({
  viewerId,
  result,
}: {
  viewerId: number
  result: PaymentResult | null
}) {
  return (
    <div className="mx-auto max-w-lg px-5 py-8">
      {result === 'paid' ? (
        <PaidResult viewerId={viewerId} />
      ) : result === 'cancelled' ? (
        <Notice tone="error" titleKey="cancelled" retry />
      ) : result === 'failed' ? (
        <Notice tone="error" titleKey="failed" retry />
      ) : result === 'flagged' ? (
        <Notice tone="warning" titleKey="flagged" bodyKey="flaggedBody" />
      ) : result === 'pending' ? (
        <Notice tone="warning" titleKey="pending" bodyKey="pendingBody" />
      ) : (
        <Notice tone="error" titleKey="unknown" retry />
      )}
    </div>
  )
}

function PaidResult({ viewerId }: { viewerId: number }) {
  const t = useTranslations('checkout.result')
  const payments = usePaymentHistoryQuery(viewerId, { fresh: true })
  const memberships = useMembershipsQuery(viewerId, { fresh: true })

  if (payments.isPending || memberships.isPending) {
    return (
      <div
        role="status"
        className="flex flex-col items-center gap-4 py-16 text-center"
      >
        <Loader2
          aria-hidden
          className="size-8 text-brand-500 motion-safe:animate-spin"
        />
        <p className="text-body font-semibold text-foreground">
          {t('verifying')}
        </p>
      </div>
    )
  }

  if (payments.isError || memberships.isError) {
    return (
      <ErrorState
        title={t('loadFailed')}
        action={
          <Button
            variant="outline"
            onClick={() => {
              void payments.refetch()
              void memberships.refetch()
            }}
          >
            {t('recheck')}
          </Button>
        }
      />
    )
  }

  const payment = payments.data[0]
  const membership = payment
    ? memberships.data.items.find(
        (item) => item.tier.id === payment.tierId && item.status === 'active'
      )
    : undefined

  if (!payment || !membership) {
    return (
      <Notice
        tone="warning"
        titleKey="unconfirmed"
        bodyKey="unconfirmedBody"
        recheck={() => {
          void payments.refetch()
          void memberships.refetch()
        }}
      />
    )
  }

  const title = publicPageTitle(membership.page)
  const alias = membership.page.alias

  return (
    <div className="space-y-4 py-4 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in">
      <div className="flex flex-col items-center text-center">
        <div className="flex size-13 items-center justify-center rounded-md bg-money-50 text-money-600 motion-safe:animate-badge-pop dark:bg-money-500/15">
          <CheckCircle2
            aria-hidden
            className="size-7 text-money-500"
            strokeWidth={2.2}
          />
        </div>
        <h2 className="mt-3 text-[1.0625rem] font-bold text-foreground">
          {t('paid')}
        </h2>
        {title ? (
          <p className="mt-1 text-[0.78125rem] text-muted-foreground">
            {t('accessActive', { name: title.name })}
          </p>
        ) : null}
      </div>

      <Card className="w-full gap-0 divide-y divide-ink-900/[.06] border-ink-900/10 p-0 text-[0.78125rem] dark:divide-white/[.08] dark:border-white/10">
        {payment.trackingCode ? (
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-muted-foreground">{t('trackingCode')}</span>
            <span
              className="numeric font-mono font-semibold text-foreground"
              dir="ltr"
            >
              {payment.trackingCode}
            </span>
          </div>
        ) : null}
        <div className="flex items-center justify-between bg-ink-50/50 px-4 py-3 dark:bg-white/[0.02]">
          <span className="font-medium text-ink-700 dark:text-ink-200">
            {t('amountPaid')}
          </span>
          <span className="numeric-price text-body font-bold text-foreground">
            <Money amountToman={payment.amountToman} />
          </span>
        </div>
      </Card>

      {alias ? (
        <Button asChild className="w-full">
          <Link href={`/${alias}`}>{t('viewContent')}</Link>
        </Button>
      ) : null}
    </div>
  )
}

/**
 * The design's error state (presentation :539-550): icon, one semibold line,
 * one button. `warning` is the same shape for results the design does not
 * show (flagged, pending, unconfirmed), which are neither success nor
 * failure and never offer a second payment.
 */
function Notice({
  tone,
  titleKey,
  bodyKey,
  retry = false,
  recheck,
}: {
  tone: 'error' | 'warning'
  titleKey: string
  bodyKey?: string
  retry?: boolean
  recheck?: () => void
}) {
  const t = useTranslations('checkout.result')
  const common = useTranslations('common')
  const hint = useCheckoutHint()
  const icon: ReactNode =
    tone === 'error' ? (
      <AlertCircle
        aria-hidden
        className="size-8 text-red-500"
        strokeWidth={1.8}
      />
    ) : titleKey === 'flagged' ? (
      <ShieldAlert
        aria-hidden
        className="size-8 text-amber-500"
        strokeWidth={1.8}
      />
    ) : (
      <Clock aria-hidden className="size-8 text-amber-500" strokeWidth={1.8} />
    )

  return (
    <div
      role="status"
      className="flex flex-col items-center gap-3 py-14 text-center"
    >
      {icon}
      <p className="text-body font-semibold text-foreground">{t(titleKey)}</p>
      {bodyKey ? (
        <p className="max-w-sm text-label leading-6 text-muted-foreground">
          {t(bodyKey)}
        </p>
      ) : null}
      {retry ? (
        <Button asChild className="mt-2">
          <Link href={hint ? checkoutHref(hint) : '/explore'}>
            {common('retry')}
          </Link>
        </Button>
      ) : null}
      {recheck ? (
        <Button variant="outline" className="mt-2" onClick={recheck}>
          {t('recheck')}
        </Button>
      ) : null}
      {tone === 'warning' ? (
        <Button asChild variant="link" className="h-auto p-0">
          <Link href="/payouts?tab=subscriptions&scope=memberships">
            {t('viewMemberships')}
          </Link>
        </Button>
      ) : null}
    </div>
  )
}

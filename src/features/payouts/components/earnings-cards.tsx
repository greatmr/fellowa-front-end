'use client'

import { ShieldCheck } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { Money, useFormatMoney } from '@/components/common/money'
import { Card } from '@/components/ui/card'
import {
  EARNINGS_PERIODS,
  type EarningKind,
  type EarningsPeriod,
  type EarningsSummary,
} from '@/features/payouts/types/payouts'
import { cn } from '@/lib/utils'

/** The design's source colours (`mockData.ts` `revenueSourcesData`), in order. */
export const KIND_SWATCH = {
  purchase: 'bg-brand-600',
  renewal: 'bg-money-500',
  upgrade: 'bg-violet-600',
} as const satisfies Record<EarningKind, string>

/** A bar's or a segment's share, for layout only: never shown as money. */
function share(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0
}

/**
 * How a bucket is labelled. Buckets are drawn in the back-end's time zone
 * (`Asia/Tehran`) and a month bucket is a Gregorian month ([PROP] BE-PAY-11),
 * so it is labelled by its start date in the locale's calendar — never by a
 * Jalali month name, which would not cover the same days.
 */
const LABEL_FORMAT = {
  day: { weekday: 'narrow' },
  week: { day: 'numeric', month: 'short' },
  month: { day: 'numeric', month: 'short' },
} as const satisfies Record<EarningsPeriod, Intl.DateTimeFormatOptions>

/** «روند درآمد» (presentation `PayoutsView.tsx:756-820`). */
export function EarningsChartCard({
  earnings,
  period,
  onPeriod,
  loading,
}: {
  earnings: EarningsSummary
  period: EarningsPeriod
  onPeriod: (period: EarningsPeriod) => void
  /** A new period is loading; the previous series stays on screen. */
  loading: boolean
}) {
  const t = useTranslations('payouts.chart')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const [hovered, setHovered] = useState<number | null>(null)
  const { buckets } = earnings.series
  const max = Math.max(0, ...buckets.map((bucket) => bucket.grossToman))

  return (
    <Card className="gap-0 p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-semibold text-foreground">
            {t('title')}
          </h3>
          <p className="mt-0.5 text-caption text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>
        <div
          role="group"
          aria-label={t('periodLabel')}
          className="flex items-center gap-0.5 rounded-md border bg-muted p-1 text-label"
        >
          {EARNINGS_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => onPeriod(value)}
              className={cn(
                'cursor-pointer rounded-sm px-2.5 py-1 transition-all',
                period === value
                  ? 'bg-card font-semibold text-foreground shadow-2xs'
                  : 'font-normal text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`periods.${value}`)}
            </button>
          ))}
        </div>
      </div>

      <ul
        aria-busy={loading}
        className={cn(
          'flex h-40 items-end gap-2.5 pt-6 transition-opacity',
          loading && 'opacity-60'
        )}
      >
        {buckets.map((bucket, index) => {
          const label = format.dateTime(new Date(bucket.startsAt), {
            ...LABEL_FORMAT[earnings.series.period],
            timeZone: earnings.timeZone,
          })
          const amount = formatMoney(bucket.grossToman)
          // The design's 8 % floor keeps a small bar visible; an empty
          // bucket draws no bar rather than a false one.
          const height =
            bucket.grossToman > 0
              ? Math.max(8, share(bucket.grossToman, max) * 100)
              : 0
          const active = hovered === index
          return (
            <li
              key={bucket.startsAt}
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              className="relative flex h-full flex-1 flex-col items-center gap-2"
            >
              <span className="sr-only">{t('bar', { label, amount })}</span>
              {active ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute -top-6 z-10 rounded-sm bg-ink-900 px-2 py-0.5 text-micro font-semibold whitespace-nowrap text-white shadow-xs dark:bg-white dark:text-ink-950"
                >
                  {amount}
                </div>
              ) : null}
              <div className="flex w-full flex-1 items-end" aria-hidden>
                <div
                  className={cn(
                    'w-full cursor-pointer rounded-t-sm transition-all duration-200',
                    active
                      ? 'bg-brand-600 dark:bg-brand-400'
                      : 'bg-brand-600/80 dark:bg-brand-500/80'
                  )}
                  style={{ height: `${height}%` }}
                />
              </div>
              <span
                aria-hidden
                className="text-caption font-medium whitespace-nowrap text-muted-foreground"
              >
                {label}
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/**
 * «تفکیک منابع درآمد» (`PayoutsView.tsx:823-877`) from `sources`. The kinds
 * are the back-end's (new membership, renewal, upgrade); tips and single-post
 * purchase have no back-end (FQ-13, FQ-31). The total is `month.grossToman`,
 * never a client sum. The percentage is a rounded display ratio of two API
 * integers.
 */
export function EarningsSourcesCard({
  earnings,
}: {
  earnings: EarningsSummary
}) {
  const t = useTranslations('payouts')
  const total = earnings.month.grossToman

  return (
    <Card className="justify-between gap-0 p-5">
      <div>
        <h3 className="text-body font-semibold text-foreground">
          {t('sources.title')}
        </h3>
        <p className="mt-0.5 text-caption text-muted-foreground">
          {t('sources.subtitle')}
        </p>

        <div
          aria-hidden
          className="mt-4 flex h-2.5 w-full overflow-hidden rounded-control bg-ink-900/5 dark:bg-white/10"
        >
          {earnings.sources.map((source) => (
            <div
              key={source.kind}
              className={KIND_SWATCH[source.kind]}
              style={{ width: `${share(source.grossToman, total) * 100}%` }}
            />
          ))}
        </div>

        <ul className="mt-4 space-y-2.5">
          {earnings.sources.map((source) => (
            <li
              key={source.kind}
              className="flex items-center justify-between gap-2 text-label"
            >
              <span className="flex items-center gap-2 text-ink-800 dark:text-ink-200">
                <span
                  aria-hidden
                  className={cn(
                    'size-2.5 shrink-0 rounded-xs',
                    KIND_SWATCH[source.kind]
                  )}
                />
                {t(`kinds.${source.kind}`)}
              </span>
              <span className="flex items-center gap-2">
                <span className="numeric-price text-caption text-muted-foreground">
                  <Money amountToman={source.grossToman} />
                </span>
                <span className="numeric min-w-8 text-end font-semibold text-foreground">
                  {t('sources.percent', {
                    value: Math.round(share(source.grossToman, total) * 100),
                  })}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex items-center justify-between border-t pt-3 text-label">
        <span className="text-muted-foreground">{t('sources.total')}</span>
        <span className="numeric-price font-semibold text-foreground">
          <Money amountToman={total} />
        </span>
      </div>
    </Card>
  )
}

/**
 * «شفافیت کسر کارمزد» (`PayoutsView.tsx:880-919`) from `fees`: the example
 * split is the back-end's (`computePaymentAmounts`), the rates as configured.
 * With a rate unset (O-1) there is no example, and the card says so instead
 * of printing a default.
 */
export function FeeTransparencyCard({
  fees,
}: {
  fees: EarningsSummary['fees']
}) {
  const t = useTranslations('payouts.fees')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const { example, platformPercent, gatewayPercent } = fees
  // A decimal string from the API, formatted for display only.
  const percent = (value: string) =>
    format.number(Number(value), { maximumFractionDigits: 2 })

  return (
    <Card className="gap-0 p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-muted-foreground" aria-hidden />
          <h3 className="text-body font-semibold text-foreground">
            {t('title')}
          </h3>
        </div>
        {example ? (
          <span className="text-label text-muted-foreground">
            {t('example', { amount: formatMoney(example.grossToman) })}
          </span>
        ) : null}
      </div>

      {example && platformPercent !== null && gatewayPercent !== null ? (
        <dl className="grid grid-cols-2 divide-y rounded-md border text-label sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-3.5">
            <dt className="text-muted-foreground">{t('gross')}</dt>
            <dd className="numeric-price mt-1 font-semibold text-foreground">
              <Money amountToman={example.grossToman} />
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="text-muted-foreground">
              {t('platform', { percent: percent(platformPercent) })}
            </dt>
            <dd className="numeric-price mt-1 font-semibold text-red-600 dark:text-red-400">
              {t('deduction', {
                amount: formatMoney(example.platformFeeToman),
              })}
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="text-muted-foreground">
              {t('gateway', { percent: percent(gatewayPercent) })}
            </dt>
            <dd className="numeric-price mt-1 font-semibold text-red-600 dark:text-red-400">
              {t('deduction', {
                amount: formatMoney(example.gatewayFeeToman),
              })}
            </dd>
          </div>
          <div className="bg-money-50/40 p-3.5 dark:bg-money-500/6">
            <dt className="text-ink-700 dark:text-ink-200">{t('net')}</dt>
            <dd className="numeric-price mt-1 font-semibold text-money-700 dark:text-money-300">
              <Money amountToman={example.netToman} />
            </dd>
          </div>
        </dl>
      ) : (
        <p className="rounded-md border px-3.5 py-3 text-label text-muted-foreground">
          {t('unavailable')}
        </p>
      )}
    </Card>
  )
}

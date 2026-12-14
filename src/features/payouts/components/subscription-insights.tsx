'use client'

import { BarChart3 } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { Card } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  METRICS_PERIODS,
  METRICS_WINDOWS,
  useAudienceMetricsQuery,
  type AudienceMetrics,
  type MetricsCounts,
  type MetricsPeriod,
  type MetricsWindow,
} from '@/features/audience'
import { BarChart } from '@/features/payouts/components/bar-chart'
import { ReportsError } from '@/features/payouts/components/report-states'
import { TierChangesCard } from '@/features/payouts/components/tier-changes-card'
import { TierDistributionCard } from '@/features/payouts/components/tier-distribution-card'
import { BUCKET_LABEL_FORMAT } from '@/features/payouts/lib/bucket-label'
import { cn, isOneOf } from '@/lib/utils'

const METRICS = ['active', 'new', 'cancelled'] as const
type Metric = (typeof METRICS)[number]

/** The design's bar tones; its emerald and amber are `money` and `amber` (FQ-8). */
const TONES = {
  active: {
    bar: 'bg-brand-600/85 dark:bg-brand-500/80',
    hover: 'bg-brand-600 dark:bg-brand-400',
  },
  new: {
    bar: 'bg-money-500/85 dark:bg-money-500/75',
    hover: 'bg-money-600 dark:bg-money-400',
  },
  cancelled: {
    bar: 'bg-amber-500/85 dark:bg-amber-500/75',
    hover: 'bg-amber-600 dark:bg-amber-400',
  },
} as const satisfies Record<Metric, { bar: string; hover: string }>

/**
 * The page's memberships over time and by tier (FE-RPT-02; presentation
 * `PayoutsView.tsx:1167-1463` @ `4de7f73`): timeframe, three-metric strip,
 * trend, tier changes and tier distribution. Every count is the back-end's.
 */
export function SubscriptionInsights({ viewerId }: { viewerId: number }) {
  const t = useTranslations('payouts.insights')
  const [timeframe, setTimeframe] = useState<MetricsWindow>('30d')
  const [period, setPeriod] = useState<MetricsPeriod>('day')
  const [metric, setMetric] = useState<Metric>('active')
  const query = useAudienceMetricsQuery(viewerId, timeframe, period)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          value={timeframe}
          onValueChange={(value) => {
            if (isOneOf(METRICS_WINDOWS, value)) setTimeframe(value)
          }}
        >
          <SelectTrigger aria-label={t('windowLabel')} className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METRICS_WINDOWS.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`windows.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-label text-muted-foreground">{t('caption')}</p>
      </div>

      {query.isPending ? (
        <MetricsSkeleton />
      ) : query.data ? (
        <>
          <MetricStrip
            totals={query.data.totals}
            selected={metric}
            onSelect={setMetric}
          />
          <TrendCard
            metrics={query.data}
            metric={metric}
            period={period}
            onPeriod={setPeriod}
            loading={query.isPlaceholderData}
          />
        </>
      ) : (
        <ReportsError
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TierChangesCard viewerId={viewerId} />
        <TierDistributionCard viewerId={viewerId} />
      </div>
    </>
  )
}

function MetricsSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-5" role="status" aria-label={tCommon('loading')}>
      <Skeleton className="h-24" />
      <Skeleton className="h-64" />
    </div>
  )
}

function MetricStrip({
  totals,
  selected,
  onSelect,
}: {
  totals: MetricsCounts
  selected: Metric
  onSelect: (metric: Metric) => void
}) {
  const t = useTranslations('payouts.insights')
  const format = useFormatter()

  return (
    <div
      role="group"
      aria-label={t('metricLabel')}
      className="grid grid-cols-1 gap-1.5 rounded-lg border bg-ink-100/70 p-1.5 sm:grid-cols-3 dark:bg-white/4"
    >
      {METRICS.map((value) => {
        const active = selected === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(value)}
            className={cn(
              'flex cursor-pointer flex-col items-start justify-between rounded-md px-4 py-3.5 text-start transition-all',
              active
                ? 'bg-card shadow-xs ring-1 ring-ink-900/10 dark:ring-white/15'
                : 'hover:bg-white/50 dark:hover:bg-white/4'
            )}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span
                className={cn(
                  'text-label font-semibold',
                  active ? 'text-foreground' : 'text-ink-600 dark:text-ink-300'
                )}
              >
                {t(`metrics.${value}.title`)}
              </span>
              <span className="text-caption text-ink-400 dark:text-ink-500">
                {t(`metrics.${value}.hint`)}
              </span>
            </span>
            <span className="numeric mt-2 text-2xl font-bold text-foreground">
              {format.number(totals[value])}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** The selected metric's trend (`PayoutsView.tsx:1239-1324`). */
function TrendCard({
  metrics,
  metric,
  period,
  onPeriod,
  loading,
}: {
  metrics: AudienceMetrics
  metric: Metric
  period: MetricsPeriod
  onPeriod: (period: MetricsPeriod) => void
  loading: boolean
}) {
  const t = useTranslations('payouts.insights')
  const tPeriods = useTranslations('payouts.chart.periods')
  const format = useFormatter()

  const bars = metrics.series.buckets.map((bucket) => {
    const label = format.dateTime(new Date(bucket.startsAt), {
      ...BUCKET_LABEL_FORMAT[metrics.series.period],
      timeZone: metrics.timeZone,
    })
    const text = t('people', { count: bucket[metric] })
    return {
      key: bucket.startsAt,
      label,
      value: bucket[metric],
      text,
      description: t('bar', { label, value: text }),
    }
  })

  return (
    <Card className="gap-0 p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-subtitle font-bold text-foreground">
            {t(`metrics.${metric}.title`)}
          </h2>
          <p className="mt-0.5 text-label text-muted-foreground">
            {t(`metrics.${metric}.subtitle`)}
          </p>
        </div>
        <Select
          value={period}
          onValueChange={(value) => {
            if (isOneOf(METRICS_PERIODS, value)) onPeriod(value)
          }}
        >
          <SelectTrigger aria-label={t('periodLabel')} className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METRICS_PERIODS.map((value) => (
              <SelectItem key={value} value={value}>
                {tPeriods(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {bars.some((bar) => bar.value > 0) ? (
        <BarChart
          bars={bars}
          busy={loading}
          className="h-48 gap-3"
          minPercent={10}
          barClassName={TONES[metric].bar}
          activeClassName={TONES[metric].hover}
          emptyClassName="bg-ink-200/70 dark:bg-white/10"
        />
      ) : (
        <div
          aria-busy={loading}
          className="flex flex-col items-center justify-center py-14 text-center"
        >
          <div
            aria-hidden
            className="flex size-11 items-center justify-center rounded-md bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300"
          >
            <BarChart3 className="size-5" />
          </div>
          <p className="mt-3 text-body font-semibold text-foreground">
            {t('noData')}
          </p>
          <p className="mt-1 text-label text-muted-foreground">
            {t(`metrics.${metric}.empty`)}
          </p>
        </div>
      )}
    </Card>
  )
}

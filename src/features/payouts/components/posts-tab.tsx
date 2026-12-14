'use client'

import {
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Eye,
  Heart,
  Info,
  LockIcon,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
  usePostInsightsListQuery,
  usePostInsightsQuery,
} from '@/features/payouts/api/payouts-hooks'
import { BarChart } from '@/features/payouts/components/bar-chart'
import { ReportsError } from '@/features/payouts/components/report-states'
import {
  UnpublishedCard,
  type ReportsPage,
} from '@/features/payouts/components/subscriptions-tab'
import { BUCKET_LABEL_FORMAT } from '@/features/payouts/lib/bucket-label'
import {
  INSIGHTS_ACCESS,
  INSIGHTS_PERIODS,
  INSIGHTS_WINDOWS,
  type InsightsAccess,
  type InsightsPeriod,
  type InsightsWindow,
  type PostInsightRow,
  type PostInsights,
} from '@/features/payouts/types/payouts'
import { AliasRequiredNotice } from '@/features/tiers'
import { Link } from '@/i18n/navigation'
import { cn, isOneOf } from '@/lib/utils'

/** The two series of the design's funnel header. */
const STEPS = ['views', 'viewers'] as const
type Step = (typeof STEPS)[number]

/** The least width one bar needs for its label; a long series scrolls. */
const BAR_MIN_PX = { day: 16, week: 44, month: 44 } as const

/**
 * «پست‌ها» (FE-RPT-05; presentation `PayoutsView.tsx:2064-2510` @ `4de7f73`),
 * reduced to views and likes (FQ-58): timeframe, total views and their trend,
 * and the figures of each post. Every number is the back-end's, up to an hour
 * old; `viewers` sums each post's daily signed-in viewers. Not built:
 * conversions, single-post sales, comments, CSV export (FQ-59).
 */
export function PostsTab({
  viewerId,
  page,
  noPage,
}: {
  viewerId: number
  page: ReportsPage
  noPage: boolean
}) {
  const t = useTranslations('payouts')

  if (noPage) {
    return <AliasRequiredNotice returnTo="/payouts" body={t('pageRequired')} />
  }
  return <Posts viewerId={viewerId} page={page} />
}

function Posts({ viewerId, page }: { viewerId: number; page: ReportsPage }) {
  const t = useTranslations('payouts.posts')
  const tWindows = useTranslations('payouts.insights')
  const [timeframe, setTimeframe] = useState<InsightsWindow>('30d')
  const [period, setPeriod] = useState<InsightsPeriod>('day')
  const query = usePostInsightsQuery(viewerId, timeframe, period)

  return (
    <div className="space-y-5">
      {page.publish && !page.publish.published ? (
        <UnpublishedCard
          text={t('unpublished')}
          viewerId={viewerId}
          blocked={page.publish.blocked}
        />
      ) : null}

      <Select
        value={timeframe}
        onValueChange={(value) => {
          if (isOneOf(INSIGHTS_WINDOWS, value)) setTimeframe(value)
        }}
      >
        <SelectTrigger aria-label={tWindows('windowLabel')} className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {INSIGHTS_WINDOWS.map((value) => (
            <SelectItem key={value} value={value}>
              {tWindows(`windows.${value}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {query.data ? (
        <Reach
          insights={query.data}
          period={period}
          onPeriod={setPeriod}
          loading={query.isPlaceholderData}
        />
      ) : query.isError ? (
        <ReportsError
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ReachSkeleton />
      )}

      <Performance viewerId={viewerId} timeframe={timeframe} />

      <div className="flex pt-1">
        <Link
          href="/posts"
          className="inline-flex items-center gap-1 rounded-sm text-label font-semibold text-ink-600 transition-colors hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-ring dark:text-ink-300 dark:hover:text-white"
        >
          {t('manage')}
          <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
    </div>
  )
}

/** The total card and the views chart (`PayoutsView.tsx:2107-2296`). */
function Reach({
  insights,
  period,
  onPeriod,
  loading,
}: {
  insights: PostInsights
  period: InsightsPeriod
  onPeriod: (period: InsightsPeriod) => void
  loading: boolean
}) {
  const t = useTranslations('payouts.posts')
  const tChart = useTranslations('payouts.chart')
  const format = useFormatter()
  const [step, setStep] = useState<Step>('views')
  const { totals, series } = insights

  const countText = (value: number) =>
    step === 'views'
      ? t('viewsCount', { count: value })
      : t('seenCount', { count: value })
  const bars = series.buckets.map((bucket) => {
    const label = format.dateTime(new Date(bucket.startsAt), {
      ...BUCKET_LABEL_FORMAT[series.period],
      timeZone: insights.timeZone,
    })
    const text = countText(bucket[step])
    return {
      key: bucket.startsAt,
      label,
      value: bucket[step],
      text,
      description: tChart('bar', { label, amount: text }),
    }
  })

  return (
    <>
      <div className="rounded-lg border bg-ink-100/70 p-1.5 dark:bg-white/4">
        <div className="flex flex-col items-start rounded-md bg-card px-5 py-4 shadow-xs ring-1 ring-ink-900/10 dark:ring-white/15">
          <span className="text-body font-semibold text-ink-700 dark:text-ink-200">
            {t('totalViews')}
          </span>
          <p className="numeric mt-2 text-2xl font-bold text-foreground">
            {format.number(totals.views)}
          </p>
          <p className="numeric mt-1 text-label text-muted-foreground">
            {t('seenCount', { count: totals.viewers })}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-subtitle font-bold text-foreground">
              {t('chartTitle')}
            </h2>
            <p className="mt-0.5 text-label text-muted-foreground">
              {t('chartSubtitle')}
            </p>
          </div>
          <Select
            value={period}
            onValueChange={(value) => {
              if (isOneOf(INSIGHTS_PERIODS, value)) onPeriod(value)
            }}
          >
            <SelectTrigger aria-label={tChart('periodLabel')} className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INSIGHTS_PERIODS.map((value) => (
                <SelectItem key={value} value={value}>
                  {tChart(`periods.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Card className="gap-0 p-5">
          <div
            role="group"
            aria-label={t('stepLabel')}
            className="mb-4 flex items-center justify-center gap-6 border-b pb-4"
          >
            {STEPS.map((value, index) => (
              <div key={value} className="flex items-center gap-6">
                {index > 0 ? (
                  <ChevronRight
                    className="size-4 shrink-0 text-ink-400 rtl:rotate-180"
                    aria-hidden
                  />
                ) : null}
                <button
                  type="button"
                  aria-pressed={step === value}
                  onClick={() => setStep(value)}
                  className="group flex cursor-pointer flex-col items-center gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex items-center gap-1 text-label font-medium text-ink-600 dark:text-ink-300">
                    {t(`steps.${value}`)}
                    <Info className="size-3 text-ink-400" aria-hidden />
                  </span>
                  <span
                    className={cn(
                      'numeric border-b-2 pb-1 text-xl font-bold transition-colors',
                      step === value
                        ? 'border-ink-900 text-foreground dark:border-white'
                        : 'border-transparent text-muted-foreground group-hover:text-foreground'
                    )}
                  >
                    {format.number(totals[value])}
                  </span>
                </button>
              </div>
            ))}
          </div>

          {totals.publishedCount > 0 && totals.views > 0 ? (
            <div className="overflow-x-auto">
              <div
                style={{
                  minWidth: bars.length * BAR_MIN_PX[series.period],
                }}
              >
                <BarChart
                  bars={bars}
                  busy={loading}
                  className={cn('h-48', bars.length > 12 ? 'gap-1' : 'gap-3')}
                  minPercent={10}
                  barClassName="bg-brand-600/85 dark:bg-brand-500/80"
                  activeClassName="bg-brand-600 dark:bg-brand-400"
                  emptyClassName="bg-ink-200/70 dark:bg-white/10"
                />
              </div>
            </div>
          ) : (
            <div
              aria-busy={loading}
              className="flex flex-col items-center justify-center py-14 text-center"
            >
              <EmptyMark />
              <p className="mt-3 text-body font-semibold text-foreground">
                {t('noData')}
              </p>
              <p className="mt-1 text-label text-muted-foreground">
                {totals.publishedCount === 0
                  ? t('noDataNoPosts')
                  : t('noDataWindow')}
              </p>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}

/** «عملکرد هر پست» (`PayoutsView.tsx:2298-2482`). */
function Performance({
  viewerId,
  timeframe,
}: {
  viewerId: number
  timeframe: InsightsWindow
}) {
  const t = useTranslations('payouts.posts')
  const tGoals = useTranslations('payouts.goals')
  const [access, setAccess] = useState<InsightsAccess>('all')
  const query = usePostInsightsListQuery(viewerId, timeframe, access)
  const items = query.data?.pages.flatMap((page) => page.items)
  // Tells «no post at all» from «none under this filter» (the tab's count).
  const all = usePostInsightsListQuery(viewerId, timeframe, 'all')
  const hasPosts = (all.data?.pages[0]?.total ?? 0) > 0

  return (
    <div className="space-y-3 pt-2">
      <h2 className="text-subtitle font-bold text-foreground">
        {t('performance')}
      </h2>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* The design's sub-tab; its sales sibling is out (FQ-58). */}
        <span className="rounded-md bg-inverse px-3.5 py-1.5 text-label font-semibold text-inverse-foreground">
          {t('reach')}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-label text-muted-foreground">
            {t('accessLabel')}
          </span>
          <Select
            value={access}
            onValueChange={(value) => {
              if (isOneOf(INSIGHTS_ACCESS, value)) setAccess(value)
            }}
          >
            <SelectTrigger aria-label={t('accessLabel')} className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INSIGHTS_ACCESS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`access.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!items && query.isError ? (
        <ReportsError
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <Card className="gap-0 overflow-hidden py-0 shadow-2xs">
          {!items ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : items.length === 0 ? (
            <NoPosts
              filtered={access !== 'all' && hasPosts}
              onShowAll={() => setAccess('all')}
            />
          ) : (
            <div
              className={cn(
                'overflow-x-auto transition-opacity',
                query.isPlaceholderData && 'opacity-60'
              )}
              aria-busy={query.isPlaceholderData}
            >
              <table className="w-full text-start text-label">
                <thead>
                  <tr className="border-b bg-muted/50 text-label text-muted-foreground">
                    <th className="py-3.5 ps-4 pe-3 text-start font-semibold">
                      {t('columns.post')}
                    </th>
                    {(
                      ['access', 'status', 'views', 'viewers', 'likes'] as const
                    ).map((column) => (
                      <th
                        key={column}
                        className="px-3 py-3.5 text-start font-semibold whitespace-nowrap last:pe-4"
                      >
                        {t(`columns.${column}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((row) => (
                    <PostRow key={row.post.id} row={row} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {query.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {query.isFetchNextPageError ? (
            <p role="alert" className="text-label text-destructive">
              {tGoals('loadMoreFailed')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetchingNextPage || query.isPlaceholderData}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage
              ? tGoals('loadingMore')
              : tGoals('loadMore')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/** No post at all, or none under the filter (`PayoutsView.tsx:2347-2383`). */
function NoPosts({
  filtered,
  onShowAll,
}: {
  filtered: boolean
  onShowAll: () => void
}) {
  const t = useTranslations('payouts.posts')
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <EmptyMark />
      <p className="mt-3 text-body font-semibold text-foreground">
        {filtered ? t('noMatchTitle') : t('emptyTitle')}
      </p>
      <p className="mt-1 max-w-sm text-label text-muted-foreground">
        {filtered ? t('noMatchBody') : t('emptyBody')}
      </p>
      {filtered ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onShowAll}
          className="mt-4"
        >
          {t('showAll')}
        </Button>
      ) : (
        <Button asChild variant="dark" size="sm" className="mt-4">
          <Link href="/posts/new">{t('createFirst')}</Link>
        </Button>
      )}
    </div>
  )
}

function PostRow({ row }: { row: PostInsightRow }) {
  const t = useTranslations('payouts.posts')
  const format = useFormatter()
  const published = row.post.status === 'published'

  return (
    <tr className="transition-colors hover:bg-muted/50">
      <td className="min-w-48 py-3.5 ps-4 pe-3">
        <p className="font-semibold text-foreground">
          {row.post.title || t('untitled')}
        </p>
        <p className="numeric mt-0.5 text-caption text-ink-500 dark:text-ink-400">
          {row.post.publishedAt
            ? format.dateTime(new Date(row.post.publishedAt), {
                dateStyle: 'short',
              })
            : '—'}
        </p>
      </td>
      <td className="px-3 py-3.5">
        {row.access === 'members' ? (
          <Badge variant="violet">
            <LockIcon aria-hidden />
            {t('badge.members')}
          </Badge>
        ) : (
          <Badge variant="neutral">{t('badge.free')}</Badge>
        )}
      </td>
      <td className="px-3 py-3.5">
        <Badge variant={published ? 'money' : 'amber'}>
          {published ? t('badge.published') : t('badge.draft')}
        </Badge>
      </td>
      <td className="numeric px-3 py-3.5 font-medium text-foreground">
        <span className="inline-flex items-center gap-1">
          <Eye className="size-3.5 text-ink-400" aria-hidden />
          {format.number(row.views)}
        </span>
      </td>
      <td className="numeric px-3 py-3.5 font-medium text-foreground">
        {format.number(row.viewers)}
      </td>
      <td className="numeric py-3.5 ps-3 pe-4 font-medium text-foreground">
        <span className="inline-flex items-center gap-1">
          <Heart className="size-3.5 text-ink-400" aria-hidden />
          {format.number(row.likes)}
        </span>
      </td>
    </tr>
  )
}

/** The design's 44px chart mark above an empty state. */
function EmptyMark() {
  return (
    <div
      aria-hidden
      className="flex size-11 items-center justify-center rounded-md bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300"
    >
      <BarChart3 className="size-5" />
    </div>
  )
}

function ReachSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-5" role="status" aria-label={tCommon('loading')}>
      <Skeleton className="h-28" />
      <Skeleton className="h-64" />
    </div>
  )
}

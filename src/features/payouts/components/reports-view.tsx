'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'

import { WalletIcon } from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  useEarningsQuery,
  usePostInsightsListQuery,
} from '@/features/payouts/api/payouts-hooks'
import { useGoalsSummaryQuery } from '@/features/creator-page'
import { EarningsTab } from '@/features/payouts/components/earnings-tab'
import { GoalsTab } from '@/features/payouts/components/goals-tab'
import { PostsTab } from '@/features/payouts/components/posts-tab'
import {
  SubscriptionsTab,
  type ReportsPage,
} from '@/features/payouts/components/subscriptions-tab'
import { TAB_COUNT, TAB_LIST, TAB_TRIGGER } from '@/features/payouts/lib/tabs'
import { replaceSearchParam } from '@/features/payouts/lib/url-params'
import type { EarningsPeriod } from '@/features/payouts/types/payouts'
import { Link } from '@/i18n/navigation'
import { isOneOf } from '@/lib/utils'

/** The design's tabs, in its order; `?tab=` names one. */
const TABS = ['subscriptions', 'earnings', 'posts', 'goals'] as const

/**
 * Reports (FE-RPT-01; presentation `PayoutsView.tsx` @ `4de7f73`):
 * subscriptions (the page's members and the account's own memberships),
 * earnings, posts (FE-RPT-05) and goals (FE-RPT-04). Every figure is the back-end's. An account with no page gets 403
 * `PAYOUTS_PAGE_REQUIRED` from the earnings routes: the page's parts then say
 * so, and the account's memberships still show (FQ-56). Not built here: exit
 * surveys (FQ-14), CSV export (FQ-59).
 */
export function ReportsView({
  viewerId,
  page,
}: {
  viewerId: number
  page: ReportsPage
}) {
  const t = useTranslations('payouts')
  const format = useFormatter()
  const searchParams = useSearchParams()
  const [period, setPeriod] = useState<EarningsPeriod>('month')

  const earningsQuery = useEarningsQuery(viewerId, period)
  // Latched: a refetch of a failed query clears its error for a while, and
  // the tabs must not be torn down (or change their default) over that.
  const [noPage, setNoPage] = useState(false)
  if (!noPage && earningsQuery.error?.code === 'PAYOUTS_PAGE_REQUIRED') {
    setNoPage(true)
  }

  const requested = searchParams.get('tab') ?? ''
  const tab = isOneOf(TABS, requested) ? requested : 'subscriptions'
  /** The design's count: payments on «درآمد و فروش». */
  const salesTotal = earningsQuery.data?.allTime.count
  // «اهداف» counts every goal; asked only once the account is known to have
  // a page (the route refuses one without).
  const goalsQuery = useGoalsSummaryQuery(
    viewerId,
    earningsQuery.isFetched && !noPage
  )
  // «پست‌ها» counts every post of the page, drafts included.
  const postsQuery = usePostInsightsListQuery(
    viewerId,
    '30d',
    'all',
    earningsQuery.isFetched && !noPage
  )
  const counts = {
    subscriptions: undefined,
    earnings: salesTotal,
    posts: postsQuery.data?.pages[0]?.total,
    goals: goalsQuery.data?.total,
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title-sm font-bold text-foreground">
            {t('title')}
          </h1>
          <p className="mt-1 text-label text-muted-foreground">
            {t('description')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="dark">
            <Link href="/payments">
              <WalletIcon className="size-4" />
              {t('openPayments')}
            </Link>
          </Button>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (isOneOf(TABS, value)) replaceSearchParam('tab', value)
        }}
        className="gap-6"
      >
        <TabsList aria-label={t('tabs.label')} className={TAB_LIST}>
          {TABS.map((value) => (
            <TabsTrigger key={value} value={value} className={TAB_TRIGGER}>
              {t(`tabs.${value}`)}
              {counts[value] !== undefined ? (
                <span className={TAB_COUNT}>
                  {format.number(counts[value])}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* The earnings answer also says whether there is a page, which
            decides the default scope: wait for it once. */}
        {!earningsQuery.isFetched ? (
          <ReportsSkeleton />
        ) : (
          <>
            <TabsContent value="subscriptions">
              <SubscriptionsTab
                viewerId={viewerId}
                page={page}
                noPage={noPage}
              />
            </TabsContent>
            <TabsContent value="earnings">
              <EarningsTab
                viewerId={viewerId}
                page={page}
                noPage={noPage}
                earningsQuery={earningsQuery}
                period={period}
                onPeriod={setPeriod}
              />
            </TabsContent>
            <TabsContent value="posts">
              <PostsTab viewerId={viewerId} page={page} noPage={noPage} />
            </TabsContent>
            <TabsContent value="goals">
              <GoalsTab viewerId={viewerId} noPage={noPage} />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}

/** The design's loading state (`PayoutsView.tsx:998-1008`). */
function ReportsSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
    </div>
  )
}

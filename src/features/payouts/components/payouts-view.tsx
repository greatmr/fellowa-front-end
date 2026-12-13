'use client'

import { CreditCard, TrendingUp } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { ReportsIcon, WalletIcon } from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CopyLinkButton } from '@/features/creator-page'
import {
  useEarningsListQuery,
  useEarningsQuery,
} from '@/features/payouts/api/payouts-hooks'
import {
  EarningsChartCard,
  EarningsSourcesCard,
  FeeTransparencyCard,
} from '@/features/payouts/components/earnings-cards'
import {
  KpiCard,
  NEUTRAL_KPI_ICON,
} from '@/features/payouts/components/kpi-card'
import { SalesTab } from '@/features/payouts/components/sales-tab'
import { TAB_COUNT, TAB_LIST, TAB_TRIGGER } from '@/features/payouts/lib/tabs'
import type {
  EarningsPeriod,
  EarningsSummary,
} from '@/features/payouts/types/payouts'
import { AliasRequiredNotice } from '@/features/tiers'
import { Link } from '@/i18n/navigation'
import type { ApiError } from '@/lib/api/errors'
import { isOneOf } from '@/lib/utils'

/** Earnings only: the payout tabs moved to `/payments` (FE-PAYOUT-02). */
const TABS = ['overview', 'sales'] as const
type Tab = (typeof TABS)[number]

const isPageRequired = (error: ApiError | null) =>
  error?.code === 'PAYOUTS_PAGE_REQUIRED'

/**
 * Reports (FE-PAYOUT-01; presentation `PayoutsView.tsx` @ `cfc9734`):
 * earnings and sales. Every figure is the back-end's (`GET /payouts/earnings`).
 * The wallet, payout request, payout history and bank account are on
 * `/payments`; the reports restructure is FE-RPT-01.
 * Not built: CSV export (FQ-44 (d)).
 */
export function PayoutsView({
  viewerId,
  pageUrl,
}: {
  viewerId: number
  /** The page's username link to copy; `null` when it cannot be built. */
  pageUrl: string | null
}) {
  const t = useTranslations('payouts')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const [tab, setTab] = useState<Tab>('overview')
  const [period, setPeriod] = useState<EarningsPeriod>('month')

  const earningsQuery = useEarningsQuery(viewerId, period)
  const salesQuery = useEarningsListQuery(viewerId)

  const queries = [earningsQuery, salesQuery]
  const pageRequired = queries.some((query) => isPageRequired(query.error))

  let body
  if (queries.some((query) => query.isPending)) {
    body = <PayoutsSkeleton />
  } else if (pageRequired) {
    body = <AliasRequiredNotice returnTo="/payouts" body={t('pageRequired')} />
  } else if (!earningsQuery.data || !salesQuery.data) {
    body = (
      <ErrorState
        title={t('loadError.title')}
        description={t('loadError.body')}
        action={
          <Button
            type="button"
            disabled={queries.some((query) => query.isFetching)}
            onClick={() => {
              for (const query of queries) {
                if (query.isError) void query.refetch()
              }
            }}
          >
            {tCommon('retry')}
          </Button>
        }
      />
    )
  } else {
    const earnings = earningsQuery.data
    const sales = salesQuery.data.pages
    // The design's page-wide empty state (`:633-641`) where it is true: the
    // page has never been paid.
    const noIncome = (sales[0]?.total ?? 0) === 0
    const noIncomeState = (
      <EmptyState
        icon={<CreditCard strokeWidth={1.5} />}
        title={t('empty.title')}
        description={t('empty.body')}
        action={
          <CopyLinkButton
            url={pageUrl}
            label={t('empty.action')}
            variant="default"
            messages={{
              copied: t('empty.copied'),
              failed: t('empty.copyFailed'),
            }}
          />
        }
      />
    )
    body = (
      <>
        <TabsContent value="overview">
          {noIncome ? (
            noIncomeState
          ) : (
            <Overview
              earnings={earnings}
              period={period}
              onPeriod={setPeriod}
              periodLoading={earningsQuery.isPlaceholderData}
            />
          )}
        </TabsContent>
        <TabsContent value="sales">
          {noIncome ? (
            noIncomeState
          ) : (
            <SalesTab
              earnings={earnings}
              items={sales.flatMap((page) => page.items)}
              total={sales[0]?.total ?? 0}
              hasMore={salesQuery.hasNextPage}
              loadingMore={salesQuery.isFetchingNextPage}
              loadMoreFailed={salesQuery.isFetchNextPageError}
              onLoadMore={() => void salesQuery.fetchNextPage()}
            />
          )}
        </TabsContent>
      </>
    )
  }

  /** The design's count: payments on «فروش». */
  const tabCount = (value: Tab): number | null =>
    value === 'sales' ? (salesQuery.data?.pages[0]?.total ?? null) : null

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
          if (isOneOf(TABS, value)) setTab(value)
        }}
        className="gap-6"
      >
        <TabsList aria-label={t('tabs.label')} className={TAB_LIST}>
          {TABS.map((value) => (
            <TabsTrigger key={value} value={value} className={TAB_TRIGGER}>
              {t(`tabs.${value}`)}
              {tabCount(value) === null ? null : (
                <span className={TAB_COUNT}>
                  {format.number(tabCount(value) ?? 0)}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        {body}
      </Tabs>
    </div>
  )
}

function Overview({
  earnings,
  period,
  onPeriod,
  periodLoading,
}: {
  earnings: EarningsSummary
  period: EarningsPeriod
  onPeriod: (period: EarningsPeriod) => void
  periodLoading: boolean
}) {
  return (
    <div className="space-y-5">
      <Kpis earnings={earnings} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
        <EarningsChartCard
          earnings={earnings}
          period={period}
          onPeriod={onPeriod}
          loading={periodLoading}
        />
        <EarningsSourcesCard earnings={earnings} />
      </div>

      <FeeTransparencyCard fees={earnings.fees} />
    </div>
  )
}

/** The earnings KPIs: gross and MRR, both from `GET /payouts/earnings`. */
function Kpis({ earnings }: { earnings: EarningsSummary }) {
  const t = useTranslations('payouts.kpi')

  return (
    <div className="grid grid-cols-2 gap-3.5">
      <KpiCard
        label={t('gross')}
        icon={<ReportsIcon className="size-3.5" />}
        iconClassName={NEUTRAL_KPI_ICON}
        amountToman={earnings.month.grossToman}
      />
      <KpiCard
        label={t('mrr')}
        icon={<TrendingUp className="size-3.5" />}
        iconClassName={NEUTRAL_KPI_ICON}
        amountToman={earnings.mrrToman}
      />
    </div>
  )
}

/** The design's loading state (`PayoutsView.tsx:611-621`), two KPIs wide. */
function PayoutsSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
      <div className="grid grid-cols-2 gap-3.5">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-48" />
    </div>
  )
}

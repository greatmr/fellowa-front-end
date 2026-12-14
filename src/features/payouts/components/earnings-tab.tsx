'use client'

import { TrendingUp } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ReportsIcon } from '@/components/icons/app-icons'
import type {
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
import {
  ReportsEmpty,
  ReportsError,
} from '@/features/payouts/components/report-states'
import { SalesTab } from '@/features/payouts/components/sales-tab'
import type { ReportsPage } from '@/features/payouts/components/subscriptions-tab'
import type { EarningsPeriod } from '@/features/payouts/types/payouts'
import { AliasRequiredNotice } from '@/features/tiers'

/**
 * «درآمد و فروش» (presentation `PayoutsView.tsx:1652-2059` @ `4de7f73`): this
 * month's gross and MRR, the trend, the sources, the fee example and the
 * sales table, all from `GET /payouts/earnings[/payments]`. The all-time and
 * average cards are FE-RPT-03.
 */
export function EarningsTab({
  page,
  noPage,
  earningsQuery,
  salesQuery,
  period,
  onPeriod,
}: {
  page: ReportsPage
  noPage: boolean
  earningsQuery: ReturnType<typeof useEarningsQuery>
  salesQuery: ReturnType<typeof useEarningsListQuery>
  period: EarningsPeriod
  onPeriod: (period: EarningsPeriod) => void
}) {
  const t = useTranslations('payouts')

  if (noPage) {
    return <AliasRequiredNotice returnTo="/payouts" body={t('pageRequired')} />
  }
  const earnings = earningsQuery.data
  const sales = salesQuery.data
  if (!earnings || !sales) {
    return (
      <ReportsError
        retrying={earningsQuery.isFetching || salesQuery.isFetching}
        onRetry={() => {
          if (earningsQuery.isError) void earningsQuery.refetch()
          if (salesQuery.isError) void salesQuery.refetch()
        }}
      />
    )
  }
  const total = sales.pages[0]?.total ?? 0
  if (total === 0) return <ReportsEmpty shareUrl={page.shareUrl} />

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3.5">
        <KpiCard
          label={t('kpi.gross')}
          icon={<ReportsIcon className="size-3.5" />}
          iconClassName={NEUTRAL_KPI_ICON}
          amountToman={earnings.month.grossToman}
        />
        <KpiCard
          label={t('kpi.mrr')}
          icon={<TrendingUp className="size-3.5" />}
          iconClassName={NEUTRAL_KPI_ICON}
          amountToman={earnings.mrrToman}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
        <EarningsChartCard
          earnings={earnings}
          period={period}
          onPeriod={onPeriod}
          loading={earningsQuery.isPlaceholderData}
        />
        <EarningsSourcesCard earnings={earnings} />
      </div>

      <FeeTransparencyCard fees={earnings.fees} />

      <SalesTab
        items={sales.pages.flatMap((p) => p.items)}
        total={total}
        hasMore={salesQuery.hasNextPage}
        loadingMore={salesQuery.isFetchingNextPage}
        loadMoreFailed={salesQuery.isFetchNextPageError}
        onLoadMore={() => void salesQuery.fetchNextPage()}
      />
    </div>
  )
}

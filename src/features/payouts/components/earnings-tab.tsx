'use client'

import { CreditCard, Receipt, TrendingUp } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ReportsIcon } from '@/components/icons/app-icons'
import type { useEarningsQuery } from '@/features/payouts/api/payouts-hooks'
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

/** The design prints these two cards' unit like the figure (`:1693, :1710`). */
const KPI_UNIT_AS_FIGURE = 'text-title-sm font-bold text-foreground'

/**
 * «درآمد و فروش» (presentation `PayoutsView.tsx:1652-2059` @ `4de7f73`): this
 * month's gross, MRR, the all-time total and average, the trend, the sources,
 * the fee example and the sales table, all from
 * `GET /payouts/earnings[/payments]`.
 */
export function EarningsTab({
  viewerId,
  page,
  noPage,
  earningsQuery,
  period,
  onPeriod,
}: {
  viewerId: number
  page: ReportsPage
  noPage: boolean
  earningsQuery: ReturnType<typeof useEarningsQuery>
  period: EarningsPeriod
  onPeriod: (period: EarningsPeriod) => void
}) {
  const t = useTranslations('payouts')

  if (noPage) {
    return <AliasRequiredNotice returnTo="/payouts" body={t('pageRequired')} />
  }
  const earnings = earningsQuery.data
  if (!earnings) {
    return (
      <ReportsError
        retrying={earningsQuery.isFetching}
        onRetry={() => void earningsQuery.refetch()}
      />
    )
  }
  if (earnings.allTime.count === 0) {
    return <ReportsEmpty shareUrl={page.shareUrl} />
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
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
        <KpiCard
          label={t('kpi.allTime')}
          icon={<CreditCard className="size-3.5" />}
          iconClassName="bg-money-50 text-money-600 dark:bg-money-500/15 dark:text-money-300"
          amountToman={earnings.allTime.grossToman}
          unitClassName={KPI_UNIT_AS_FIGURE}
        />
        <KpiCard
          label={t('kpi.average')}
          icon={<Receipt className="size-3.5" />}
          iconClassName={NEUTRAL_KPI_ICON}
          amountToman={earnings.allTime.averageGrossToman}
          unitClassName={KPI_UNIT_AS_FIGURE}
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

      <SalesTab viewerId={viewerId} total={earnings.allTime.count} />
    </div>
  )
}

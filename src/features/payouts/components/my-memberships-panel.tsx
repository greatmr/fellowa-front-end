'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  CancelMembershipDialog,
  filterMemberships,
  MembershipsEmpty,
  MembershipsGrid,
  SearchField,
  type SupporterMembership,
  type useMembershipsQuery,
  type useMembershipsSummaryQuery,
} from '@/features/memberships'
import { ReportsError } from '@/features/payouts/components/report-states'
import { cn } from '@/lib/utils'

/**
 * «عضویت‌های من» (presentation `PayoutsView.tsx:1468-1645` @ `4de7f73`), the
 * supporter's side: the account's active memberships, the server's sum, and
 * the cancel dialog. The average and next-renewal cards are FE-RPT-02. The
 * search runs over the rows loaded.
 */
export function MyMembershipsPanel({
  viewerId,
  membershipsQuery,
  summaryQuery,
}: {
  viewerId: number
  membershipsQuery: ReturnType<typeof useMembershipsQuery>
  summaryQuery: ReturnType<typeof useMembershipsSummaryQuery>
}) {
  const t = useTranslations('memberships')
  const tCommon = useTranslations('common')
  const [search, setSearch] = useState('')
  const [toCancel, setToCancel] = useState<SupporterMembership | null>(null)

  let body: ReactNode
  if (membershipsQuery.isPending || summaryQuery.isPending) {
    body = (
      <div
        className="grid grid-cols-2 gap-3.5"
        role="status"
        aria-label={tCommon('loading')}
      >
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )
  } else if (!membershipsQuery.data || !summaryQuery.data) {
    body = (
      <ReportsError
        retrying={membershipsQuery.isFetching || summaryQuery.isFetching}
        onRetry={() => {
          if (membershipsQuery.isError) void membershipsQuery.refetch()
          if (summaryQuery.isError) void summaryQuery.refetch()
        }}
      />
    )
  } else {
    const summary = summaryQuery.data
    // The design lists active memberships; a cancelled one leaves the list,
    // and an expired one is over.
    const memberships = membershipsQuery.data.items.filter(
      (item) => item.status === 'active'
    )
    body = (
      <>
        <div className="grid grid-cols-2 gap-3.5">
          <Kpi
            label={t('kpi.activeCount')}
            sub={t('kpi.activeSub')}
            value={t('kpi.pages', { count: summary.activeCount })}
          />
          <Kpi
            highlighted
            label={t('kpi.monthlyTotal')}
            sub={t('kpi.monthlySub')}
            value={<Money amountToman={summary.activeTotalToman} />}
          />
        </div>
        {memberships.length > 0 ? (
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder={t('search.memberships')}
            className="max-w-md"
          />
        ) : null}
        <MembershipsGrid
          items={filterMemberships(memberships, search)}
          empty={
            <MembershipsEmpty
              filtered={memberships.length > 0 && search.trim() !== ''}
              onClearSearch={() => setSearch('')}
            />
          }
          onCancel={setToCancel}
        />
      </>
    )
  }

  return (
    <div className="space-y-5">
      {body}
      <CancelMembershipDialog
        viewerId={viewerId}
        membership={toCancel}
        onClose={() => setToCancel(null)}
      />
    </div>
  )
}

function Kpi({
  label,
  value,
  sub,
  highlighted = false,
}: {
  label: string
  value: ReactNode
  sub: string
  highlighted?: boolean
}) {
  return (
    <Card
      className={cn(
        'gap-0 p-4',
        highlighted &&
          'border-brand-600/30 bg-brand-50/20 dark:border-brand-400/30 dark:bg-brand-500/5'
      )}
    >
      <p
        className={cn(
          'text-label',
          highlighted
            ? 'font-medium text-brand-700 dark:text-brand-300'
            : 'text-muted-foreground'
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          'numeric-price mt-1.5 text-title-sm font-bold',
          highlighted ? 'text-brand-700 dark:text-brand-200' : 'text-foreground'
        )}
      >
        {value}
      </p>
      <p
        className={cn(
          'mt-0.5 text-label',
          highlighted
            ? 'text-brand-600/75 dark:text-brand-300/75'
            : 'text-muted-foreground'
        )}
      >
        {sub}
      </p>
    </Card>
  )
}

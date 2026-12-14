'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebouncedValue } from '@/features/audience'
import {
  CancelMembershipDialog,
  DATE_FORMAT,
  MEMBERSHIP_SEARCH_MAX,
  MembershipsEmpty,
  MembershipsGrid,
  SearchField,
  type SupporterMembership,
  useMembershipsQuery,
  type useMembershipsSummaryQuery,
} from '@/features/memberships'
import { ReportsError } from '@/features/payouts/components/report-states'
import { cn } from '@/lib/utils'

/**
 * «عضویت‌های من» (presentation `PayoutsView.tsx:1468-1645` @ `4de7f73`), the
 * supporter's side: the account's active memberships, the server's sum, and
 * the cancel dialog. The sum, the average and the next renewal are the
 * server's, and so is the search (`q`).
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
  const format = useFormatter()
  const typed = search.trim().replace(/^@/, '').slice(0, MEMBERSHIP_SEARCH_MAX)
  const debounced = useDebouncedValue(typed)
  // An emptied field goes back to the full list at once.
  const q = typed ? debounced : ''
  const searchQuery = useMembershipsQuery(viewerId, { q, enabled: q !== '' })

  let body: ReactNode
  if (membershipsQuery.isPending || summaryQuery.isPending) {
    body = (
      <div
        className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
        role="status"
        aria-label={tCommon('loading')}
      >
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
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
    const active = (items: SupporterMembership[]) =>
      items.filter((item) => item.status === 'active')
    const memberships = active(membershipsQuery.data.items)
    // Until the first answer to a search, the full list stays.
    const found =
      q && searchQuery.data ? active(searchQuery.data.items) : memberships
    const next = summary.nextRenewal
    body = (
      <>
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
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
          <Kpi
            label={t('kpi.average')}
            sub={t('kpi.averageSub')}
            value={
              summary.averageToman === null ? (
                '—'
              ) : (
                <Money amountToman={summary.averageToman} />
              )
            }
          />
          <Kpi
            label={t('kpi.nextRenewal')}
            sub={
              next
                ? (next.page.pageName ?? next.tier.title)
                : t('kpi.noRenewal')
            }
            value={
              next ? format.dateTime(new Date(next.endsAt), DATE_FORMAT) : '—'
            }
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
        {q && searchQuery.isError ? (
          <ReportsError
            retrying={searchQuery.isFetching}
            onRetry={() => void searchQuery.refetch()}
          />
        ) : (
          <MembershipsGrid
            items={found}
            empty={
              <MembershipsEmpty
                filtered={memberships.length > 0 && q !== ''}
                onClearSearch={() => setSearch('')}
              />
            }
            onCancel={setToCancel}
          />
        )}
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
          'mt-0.5 truncate text-label',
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

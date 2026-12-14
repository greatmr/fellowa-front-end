'use client'

import { Info, RocketIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'

import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AudienceKpis, useAudienceSummaryQuery } from '@/features/audience'
import { PublishButton, PublishPageProvider } from '@/features/dashboard'
import {
  useMembershipsQuery,
  useMembershipsSummaryQuery,
} from '@/features/memberships'
import { MyMembershipsPanel } from '@/features/payouts/components/my-memberships-panel'
import {
  ReportsEmpty,
  ReportsError,
} from '@/features/payouts/components/report-states'
import { SubscriptionInsights } from '@/features/payouts/components/subscription-insights'
import { replaceSearchParam } from '@/features/payouts/lib/url-params'
import { AliasRequiredNotice } from '@/features/tiers'
import { cn, isOneOf } from '@/lib/utils'

/** What the page route knows about the caller's own page. */
export type ReportsPage = {
  /** The username link to copy; `null` unless the page is published. */
  shareUrl: string | null
  /**
   * `null` when the setup facts could not be read: nothing about publishing
   * is then claimed or offered.
   */
  publish: { published: boolean; blocked: boolean } | null
}

/** `?scope=`: the page's side or the supporter's. Explicit, never a mode. */
const SCOPES = ['page', 'memberships'] as const

/**
 * The subscriptions tab (presentation `PayoutsView.tsx:1036-1158`,
 * `:1468-1645` @ `4de7f73`).
 */
export function SubscriptionsTab({
  viewerId,
  page,
  noPage,
}: {
  viewerId: number
  page: ReportsPage
  noPage: boolean
}) {
  const t = useTranslations('payouts')
  const format = useFormatter()
  const searchParams = useSearchParams()
  const summaryQuery = useAudienceSummaryQuery(viewerId)
  const membershipsQuery = useMembershipsQuery(viewerId)
  const membershipsSummaryQuery = useMembershipsSummaryQuery(viewerId)

  const requested = searchParams.get('scope') ?? ''
  const scope = isOneOf(SCOPES, requested)
    ? requested
    : noPage
      ? 'memberships'
      : 'page'

  const counts = {
    page: summaryQuery.data?.payingCount,
    memberships: membershipsSummaryQuery.data?.activeCount,
  }
  const updatedAt =
    scope === 'page'
      ? summaryQuery.dataUpdatedAt
      : membershipsQuery.dataUpdatedAt

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t('scope.label')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {SCOPES.map((value) => {
            const active = scope === value
            const count = counts[value]
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => replaceSearchParam('scope', value)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-1.5 text-label font-semibold transition-colors',
                  active
                    ? 'bg-inverse text-inverse-foreground'
                    : 'bg-ink-100/70 text-muted-foreground hover:bg-ink-100 dark:bg-white/5 dark:hover:bg-white/10'
                )}
              >
                {t(`scope.${value}`)}
                {count === undefined ? null : (
                  <span
                    className={cn(
                      'numeric rounded-sm px-1.5 py-0.5 text-caption font-semibold',
                      active
                        ? 'bg-white/15 dark:bg-ink-900/10'
                        : 'bg-ink-900/8 dark:bg-white/10'
                    )}
                  >
                    {format.number(count)}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {updatedAt > 0 ? (
          <p className="flex items-center gap-1.5 text-label text-muted-foreground">
            <Info className="size-3.5 shrink-0" aria-hidden />
            <span className="numeric">
              {t('lastUpdated', {
                time: format.dateTime(new Date(updatedAt), {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })}
            </span>
          </p>
        ) : null}
      </div>

      {scope === 'memberships' ? (
        <MyMembershipsPanel
          viewerId={viewerId}
          membershipsQuery={membershipsQuery}
          summaryQuery={membershipsSummaryQuery}
        />
      ) : noPage ? (
        <AliasRequiredNotice returnTo="/payouts" body={t('pageRequired')} />
      ) : (
        <>
          {page.publish && !page.publish.published ? (
            <UnpublishedCard
              text={t('unpublished')}
              viewerId={viewerId}
              blocked={page.publish.blocked}
            />
          ) : null}
          <MyPage
            viewerId={viewerId}
            summaryQuery={summaryQuery}
            shareUrl={page.shareUrl}
          />
        </>
      )}
    </div>
  )
}

function MyPage({
  viewerId,
  summaryQuery,
  shareUrl,
}: {
  viewerId: number
  summaryQuery: ReturnType<typeof useAudienceSummaryQuery>
  shareUrl: string | null
}) {
  const tCommon = useTranslations('common')

  if (summaryQuery.isPending) {
    return (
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
  }
  const summary = summaryQuery.data
  if (!summary) {
    return (
      <ReportsError
        retrying={summaryQuery.isFetching}
        onRetry={() => void summaryQuery.refetch()}
      />
    )
  }
  // Nobody has joined, followed or paid yet.
  if (
    summary.payingCount === 0 &&
    summary.paidCount === 0 &&
    summary.followerCount === 0
  ) {
    return <ReportsEmpty shareUrl={shareUrl} />
  }
  return (
    <>
      <AudienceKpis summary={summary} />
      <SubscriptionInsights viewerId={viewerId} />
    </>
  )
}

/** «صفحه شما هنوز منتشر نشده است» (`PayoutsView.tsx:1093-1112`). */
export function UnpublishedCard({
  text,
  viewerId,
  blocked,
}: {
  text: string
  viewerId: number
  blocked: boolean
}) {
  return (
    <Card className="flex-row flex-wrap items-center justify-between gap-3 bg-ink-50/70 px-4 py-3 dark:bg-white/3">
      <p className="text-label font-medium text-ink-700 dark:text-ink-200">
        {text}
      </p>
      <PublishPageProvider viewerId={viewerId}>
        <PublishButton
          variant="inverse"
          blocked={blocked}
          icon={<RocketIcon className="size-3.5" aria-hidden />}
        />
      </PublishPageProvider>
    </Card>
  )
}

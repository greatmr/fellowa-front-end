'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useFormatter, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { ErrorState } from '@/components/common/error-state'
import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  PaymentHistoryTab,
  PaymentsTable,
  usePaymentRows,
  usePaymentSummaryQuery,
} from '@/features/memberships'
import {
  payoutKeys,
  usePaymentMethodQuery,
  useRequestWithdrawalMutation,
  useWithdrawalStatusQuery,
  useWithdrawalsQuery,
} from '@/features/payouts/api/payouts-hooks'
import { IbanCard } from '@/features/payouts/components/iban-card'
import { PayoutGateCard } from '@/features/payouts/components/payout-gate-card'
import { PayoutHistoryTab } from '@/features/payouts/components/payout-history-tab'
import { PayoutHistoryTable } from '@/features/payouts/components/payout-history-table'
import { SettlementGuideCard } from '@/features/payouts/components/settlement-guide-card'
import { WalletKpis } from '@/features/payouts/components/wallet-kpis'
import { gateNote, refusalMessage } from '@/features/payouts/lib/payout-gate'
import { PAYOUT_REFUSALS } from '@/features/payouts/types/payouts'
import { TAB_COUNT, TAB_LIST, TAB_TRIGGER } from '@/features/payouts/lib/tabs'
import { replaceSearchParam } from '@/features/payouts/lib/url-params'
import { isOneOf } from '@/lib/utils'

/** The design's four tabs, in its order; `?tab=` names one. */
const TABS = [
  'overview',
  'methods',
  'payout_history',
  'payment_history',
] as const
type Tab = (typeof TABS)[number]

/** Rows in the overview's previews (`:880-881`). */
const PREVIEW_PAYOUTS = 5
const PREVIEW_PAYMENTS = 4

/**
 * Payments (FE-PAYOUT-02; presentation `SupporterPaymentsView.tsx` @
 * `4de7f73`): the wallet, the payout request, the bank account, and the
 * payout and own-payment histories. Every figure is the back-end's: the
 * withdrawal status decides the balance and whether a request would be
 * refused (a request sends no amount). Since BE-PAY-14 the reads always
 * answer: an account with no page, or with O-8 unset, gets the same four
 * wallet cards, the request card (refused, with the reason) and all four tabs,
 * with zeros — `hasPage` and `unavailable` are fields of the answer, never an
 * error to branch on (FE-PAYOUT-04). Not built: CSV export and row selection
 * (FQ-59).
 */
export function PaymentsView({ viewerId }: { viewerId: number }) {
  const t = useTranslations('payments')
  const tPayouts = useTranslations('payouts')
  const tCommon = useTranslations('common')
  const tMemberships = useTranslations('memberships')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

  const statusQuery = useWithdrawalStatusQuery(viewerId)
  const listQuery = useWithdrawalsQuery(viewerId)
  const methodQuery = usePaymentMethodQuery(viewerId)
  const request = useRequestWithdrawalMutation(viewerId)
  const { rows: paymentRows, paidQuery, failedQuery } = usePaymentRows(viewerId)

  const summaryQuery = usePaymentSummaryQuery(viewerId)
  const requested = searchParams.get('tab') ?? ''
  const tab: Tab = isOneOf(TABS, requested) ? requested : 'overview'

  const status = statusQuery.data ?? null

  function requestPayout() {
    if (!status || request.isPending) return
    const minimum = status.minimumPayoutToman
    if (status.refusal) {
      const message = refusalMessage(
        status.refusal,
        minimum,
        tPayouts,
        formatMoney
      )
      if (status.refusal === 'PAYOUTS_BELOW_MINIMUM') toast.error(message)
      else toast.info(message)
      if (status.refusal === 'PAYOUTS_METHOD_REQUIRED')
        replaceSearchParam('tab', 'methods')
      // The cached refusal may be stale (a payout settled meanwhile): the
      // next click reads the server's answer.
      void queryClient.invalidateQueries({
        queryKey: payoutKeys.status(viewerId),
      })
      return
    }
    request.mutate(undefined, {
      onSuccess: () => toast.success(tPayouts('request.success')),
      onError: (error) => {
        if (error.status === 401) toast.error(tPayouts('sessionExpired'))
        else if (error.code === 'INTEGRATION_NOT_CONFIGURED')
          toast.error(tPayouts('request.unavailable'))
        else if (error.code && isOneOf(PAYOUT_REFUSALS, error.code))
          toast.error(
            refusalMessage(error.code, minimum, tPayouts, formatMoney)
          )
        else toast.error(tPayouts('request.failed'))
      },
    })
  }

  const queries = [
    statusQuery,
    listQuery,
    methodQuery,
    summaryQuery,
    paidQuery,
    failedQuery,
  ]
  const payouts = listQuery.data
  const method = methodQuery.data
  const summary = summaryQuery.data

  let body: ReactNode
  if (queries.some((query) => query.isPending)) {
    body = <PaymentsSkeleton />
  } else if (!status || !payouts || method === undefined || !summary) {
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
    body = (
      <>
        <TabsContent value="overview" className="space-y-6">
          <WalletKpis status={status} payments={summary} />
          <PayoutGateCard
            status={status}
            method={method}
            requesting={request.isPending}
            onRequest={requestPayout}
          />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
            <div className="min-w-0 space-y-4">
              <PayoutHistoryTable
                rows={payouts.slice(0, PREVIEW_PAYOUTS)}
                header={
                  <PreviewHeader
                    title={tPayouts('history.recent')}
                    count={payouts.length}
                    onViewAll={() =>
                      replaceSearchParam('tab', 'payout_history')
                    }
                  />
                }
                emptyLine={tPayouts('history.emptyTitle')}
              />
              <PaymentsTable
                rows={paymentRows.slice(0, PREVIEW_PAYMENTS)}
                header={
                  <PreviewHeader
                    title={t('overview.recentPayments')}
                    count={paymentRows.length}
                    onViewAll={() =>
                      replaceSearchParam('tab', 'payment_history')
                    }
                  />
                }
                emptyLine={tMemberships('history.emptyTitle')}
              />
            </div>
            <div>
              <IbanCard
                viewerId={viewerId}
                method={method}
                noPage={!status.hasPage}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="methods">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <IbanCard
              viewerId={viewerId}
              method={method}
              noPage={!status.hasPage}
            />
            <SettlementGuideCard
              minimumPayoutToman={status.minimumPayoutToman}
              holdDays={status.holdDays}
            />
          </div>
        </TabsContent>

        <TabsContent value="payout_history">
          <PayoutHistoryTab payouts={payouts} />
        </TabsContent>

        <TabsContent value="payment_history">
          <PaymentHistoryTab rows={paymentRows} />
        </TabsContent>
      </>
    )
  }

  /** The design's counts: the two histories. */
  const tabCount = (value: Tab): number | null =>
    value === 'payout_history'
      ? (payouts?.length ?? null)
      : value === 'payment_history'
        ? paidQuery.data && failedQuery.data
          ? paymentRows.length
          : null
        : null

  const needsIban = status !== null && status.hasPage && !status.hasPayoutMethod
  const canRequest = status !== null && status.refusal === null
  const requestHint = status
    ? needsIban
      ? tPayouts('request.hintNeedsIban')
      : gateNote(status, tPayouts, formatMoney)
    : null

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
          {/* Refused: still focusable and clickable, so the click can say
              why (the prototype's toast); `aria-disabled` tells AT. */}
          <Button
            type="button"
            variant={canRequest ? 'default' : 'dark'}
            disabled={!status || request.isPending}
            aria-disabled={status !== null && !canRequest ? true : undefined}
            aria-describedby={requestHint ? 'payout-request-hint' : undefined}
            title={requestHint ?? undefined}
            onClick={requestPayout}
          >
            {needsIban
              ? tPayouts('request.actionNeedsIban')
              : tPayouts('request.action')}
          </Button>
          {requestHint ? (
            <span id="payout-request-hint" className="sr-only">
              {requestHint}
            </span>
          ) : null}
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
          {TABS.map((value) => {
            const count = tabCount(value)
            return (
              <TabsTrigger key={value} value={value} className={TAB_TRIGGER}>
                {t(`tabs.${value}`)}
                {count === null ? null : (
                  <span className={TAB_COUNT}>{format.number(count)}</span>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>
        {body}
      </Tabs>
    </div>
  )
}

/** A preview table's title row (`:443-457`, `:559-575`). */
function PreviewHeader({
  title,
  count,
  onViewAll,
}: {
  title: string
  count: number
  onViewAll: () => void
}) {
  const t = useTranslations('payments.overview')
  return (
    <div className="flex items-center justify-between gap-2 border-b px-4 py-3.5">
      <h3 className="text-body font-semibold text-foreground">{title}</h3>
      {count > 0 ? (
        <button
          type="button"
          onClick={onViewAll}
          className="cursor-pointer text-label font-semibold text-link hover:underline"
        >
          {t('viewAll', { count })}
        </button>
      ) : null}
    </div>
  )
}

/** The loading state; also the route's `Suspense` fallback, never a blank. */
export function PaymentsSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-48" />
    </div>
  )
}

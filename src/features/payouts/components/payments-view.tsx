'use client'

import { useQueryClient } from '@tanstack/react-query'
import { CreditCard } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  NoPayments,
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
import {
  PayoutHistoryEmpty,
  PayoutHistoryTable,
} from '@/features/payouts/components/payout-history-table'
import { SettlementGuideCard } from '@/features/payouts/components/settlement-guide-card'
import { WalletKpis } from '@/features/payouts/components/wallet-kpis'
import { gateNote, refusalMessage } from '@/features/payouts/lib/payout-gate'
import { PAYOUT_REFUSALS } from '@/features/payouts/types/payouts'
import { TAB_COUNT, TAB_LIST, TAB_TRIGGER } from '@/features/payouts/lib/tabs'
import { replaceSearchParam } from '@/features/payouts/lib/url-params'
import type { ApiError } from '@/lib/api/errors'
import { isOneOf } from '@/lib/utils'

/** The design's four tabs, in its order; `?tab=` names one. */
const TABS = [
  'overview',
  'methods',
  'payout_history',
  'payment_history',
] as const
type Tab = (typeof TABS)[number]

/** What an account with no page has: its own payments (FQ-56). */
const NO_PAGE_TABS = ['payment_history'] as const

/** Rows in the overview's previews (`:880-881`). */
const PREVIEW_PAYOUTS = 5
const PREVIEW_PAYMENTS = 4

const isPageRequired = (error: ApiError | null) =>
  error?.code === 'PAYOUTS_PAGE_REQUIRED'

/**
 * Payments (FE-PAYOUT-02; presentation `SupporterPaymentsView.tsx` @
 * `4de7f73`): the wallet, the payout request, the bank account, and the
 * payout and own-payment histories. Every figure is the back-end's: the
 * withdrawal status decides the balance and whether a request would be
 * refused (a request sends no amount). An account with no page gets 403
 * `PAYOUTS_PAGE_REQUIRED` from the payout routes and sees its own payments
 * only: the API's answer decides, never a role. Not built: CSV export and row
 * selection (FQ-59).
 */
export function PaymentsView({ viewerId }: { viewerId: number }) {
  const t = useTranslations('payments')
  const tPayouts = useTranslations('payouts')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

  const statusQuery = useWithdrawalStatusQuery(viewerId)
  const listQuery = useWithdrawalsQuery(viewerId)
  const methodQuery = usePaymentMethodQuery(viewerId)
  const request = useRequestWithdrawalMutation(viewerId)
  const { rows: paymentRows, paidQuery, failedQuery } = usePaymentRows(viewerId)

  const noPage =
    isPageRequired(statusQuery.error) || isPageRequired(listQuery.error)
  // The totals sit on the overview, which an account with no page has not.
  const summaryQuery = usePaymentSummaryQuery(viewerId, { enabled: !noPage })
  const tabs: readonly Tab[] = noPage ? NO_PAGE_TABS : TABS
  const requested = searchParams.get('tab') ?? ''
  const tab: Tab = isOneOf(tabs, requested)
    ? requested
    : (tabs[0] ?? 'overview')

  const result = noPage ? undefined : statusQuery.data
  const status = result?.kind === 'ready' ? result.status : null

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

  // The payout routes first tell whether there is a page at all; only then do
  // their other answers matter.
  const historyQueries = [paidQuery, failedQuery]
  const queries = noPage
    ? historyQueries
    : [statusQuery, listQuery, methodQuery, summaryQuery, ...historyQueries]
  const payouts = listQuery.data
  const method = methodQuery.data

  let body: ReactNode
  if (statusQuery.isPending || queries.some((query) => query.isPending)) {
    body = <PaymentsSkeleton />
  } else if (queries.some((query) => query.data === undefined)) {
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
    const history = (
      <TabsContent value="payment_history">
        <PaymentHistoryTab rows={paymentRows} />
      </TabsContent>
    )
    body =
      noPage ||
      !result ||
      !payouts ||
      method === undefined ||
      !summaryQuery.data ? (
        history
      ) : (
        <>
          <TabsContent value="overview" className="space-y-6">
            <WalletKpis status={status} payments={summaryQuery.data} />
            {status ? (
              <>
                <PayoutGateCard
                  status={status}
                  method={method}
                  requesting={request.isPending}
                  onRequest={requestPayout}
                />
              </>
            ) : (
              <EmptyState
                icon={<CreditCard strokeWidth={1.5} />}
                title={tPayouts('unavailable.title')}
                description={tPayouts('unavailable.body')}
              />
            )}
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
                  empty={
                    <PayoutHistoryEmpty
                      title={tPayouts('history.emptyTitle')}
                      description={tPayouts('history.emptyBody')}
                    />
                  }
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
                  empty={<NoPayments />}
                />
              </div>
              <div>
                <IbanCard viewerId={viewerId} method={method} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="methods">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <IbanCard viewerId={viewerId} method={method} />
              <SettlementGuideCard
                minimumPayoutToman={status?.minimumPayoutToman ?? null}
                holdDays={status?.holdDays ?? null}
              />
            </div>
          </TabsContent>

          <TabsContent value="payout_history">
            <PayoutHistoryTab payouts={payouts} />
          </TabsContent>

          {history}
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

  const needsIban = status !== null && !status.hasPayoutMethod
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
        {result ? (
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
        ) : null}
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (isOneOf(TABS, value)) replaceSearchParam('tab', value)
        }}
        className="gap-6"
      >
        <TabsList aria-label={t('tabs.label')} className={TAB_LIST}>
          {tabs.map((value) => {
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

function PaymentsSkeleton() {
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

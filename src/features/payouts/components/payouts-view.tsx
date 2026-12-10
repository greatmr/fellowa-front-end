'use client'

import { Clock, CreditCard, TrendingUp } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { Money, useFormatMoney } from '@/components/common/money'
import { ReportsIcon, WalletIcon } from '@/components/icons/app-icons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  payoutKeys,
  useEarningsListQuery,
  useEarningsQuery,
  usePaymentMethodQuery,
  useRequestWithdrawalMutation,
  useWithdrawalStatusQuery,
  useWithdrawalsQuery,
} from '@/features/payouts/api/payouts-hooks'
import {
  EarningsChartCard,
  EarningsSourcesCard,
  FeeTransparencyCard,
} from '@/features/payouts/components/earnings-cards'
import { IbanCard } from '@/features/payouts/components/iban-card'
import { PayoutHistoryTab } from '@/features/payouts/components/payout-history-tab'
import {
  PayoutHistoryEmpty,
  PayoutHistoryTable,
} from '@/features/payouts/components/payout-history-table'
import { SalesTab } from '@/features/payouts/components/sales-tab'
import { SettlementGuideCard } from '@/features/payouts/components/settlement-guide-card'
import {
  PAYOUT_REFUSALS,
  type EarningsPeriod,
  type EarningsSummary,
  type PaymentMethod,
  type Payout,
  type PayoutRefusal,
  type WithdrawalStatus,
  type WithdrawalStatusResult,
} from '@/features/payouts/types/payouts'
import { CopyLinkButton } from '@/features/creator-page'
import { AliasRequiredNotice } from '@/features/tiers'
import type { ApiError } from '@/lib/api/errors'
import { cn, isOneOf } from '@/lib/utils'

/** The design's four tabs, in its order. */
const TABS = ['overview', 'sales', 'history', 'methods'] as const
type Tab = (typeof TABS)[number]

/** Rows in the overview's history preview (`PayoutsView.tsx:923`). */
const PREVIEW_ROWS = 5

type Translate = ReturnType<typeof useTranslations<'payouts'>>
type FormatMoney = ReturnType<typeof useFormatMoney>

const isPageRequired = (error: ApiError | null) =>
  error?.code === 'PAYOUTS_PAGE_REQUIRED'

/** The toast the prototype raises for a refused request (`:142-153`). */
function refusalMessage(
  refusal: PayoutRefusal,
  minimumPayoutToman: number | null,
  t: Translate,
  formatMoney: FormatMoney
): string {
  switch (refusal) {
    case 'PAYOUTS_OPEN_PAYOUT':
      return t('request.open')
    case 'PAYOUTS_METHOD_REQUIRED':
      return t('request.methodRequired')
    case 'PAYOUTS_BELOW_MINIMUM':
      return minimumPayoutToman === null
        ? t('request.failed')
        : t('request.belowMinimum', {
            amount: formatMoney(minimumPayoutToman),
          })
  }
}

/**
 * Reports (FE-PAYOUT-01; presentation `PayoutsView.tsx` @ `cfc9734`):
 * earnings, sales, payout request and history, and the bank account.
 * Everything here is the back-end's: `GET /payouts/withdrawals/status`
 * decides the balance and whether a request would be refused (a request
 * sends no amount), and `GET /payouts/earnings` sums every earnings figure.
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
  const formatMoney = useFormatMoney()
  const format = useFormatter()
  const [tab, setTab] = useState<Tab>('overview')
  const [period, setPeriod] = useState<EarningsPeriod>('month')

  const statusQuery = useWithdrawalStatusQuery(viewerId)
  const listQuery = useWithdrawalsQuery(viewerId)
  const methodQuery = usePaymentMethodQuery(viewerId)
  const request = useRequestWithdrawalMutation(viewerId)
  const queryClient = useQueryClient()
  const earningsQuery = useEarningsQuery(viewerId, period)
  const salesQuery = useEarningsListQuery(viewerId)

  const queries = [
    statusQuery,
    listQuery,
    methodQuery,
    earningsQuery,
    salesQuery,
  ]
  const result = statusQuery.data
  const status = result?.kind === 'ready' ? result.status : null
  const minimumPayoutToman = status?.minimumPayoutToman ?? null

  function requestPayout() {
    if (!status || request.isPending) return
    if (status.refusal) {
      const message = refusalMessage(
        status.refusal,
        minimumPayoutToman,
        t,
        formatMoney
      )
      if (status.refusal === 'PAYOUTS_BELOW_MINIMUM') toast.error(message)
      else toast.info(message)
      if (status.refusal === 'PAYOUTS_METHOD_REQUIRED') setTab('methods')
      // The cached refusal may be stale (a payout settled meanwhile): the
      // next click reads the server's answer.
      void queryClient.invalidateQueries({
        queryKey: payoutKeys.status(viewerId),
      })
      return
    }
    request.mutate(undefined, {
      onSuccess: () => toast.success(t('request.success')),
      onError: (error) => {
        if (error.status === 401) toast.error(t('sessionExpired'))
        else if (error.code === 'INTEGRATION_NOT_CONFIGURED')
          toast.error(t('request.unavailable'))
        else if (error.code && isOneOf(PAYOUT_REFUSALS, error.code))
          toast.error(
            refusalMessage(error.code, minimumPayoutToman, t, formatMoney)
          )
        else toast.error(t('request.failed'))
      },
    })
  }

  const canRequest = status !== null && status.refusal === null
  const pageRequired = queries.some((query) => isPageRequired(query.error))

  let body
  if (queries.some((query) => query.isPending)) {
    body = <PayoutsSkeleton />
  } else if (pageRequired) {
    body = <AliasRequiredNotice returnTo="/payouts" body={t('pageRequired')} />
  } else if (
    statusQuery.isError ||
    listQuery.isError ||
    methodQuery.isError ||
    !result ||
    !listQuery.data ||
    methodQuery.data === undefined ||
    !earningsQuery.data ||
    !salesQuery.data
  ) {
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
    const payouts = listQuery.data
    const method = methodQuery.data
    const earnings = earningsQuery.data
    const sales = salesQuery.data.pages
    // The design's page-wide empty state (`:633-641`) where it is true: the
    // page has never been paid. History and the bank account stay reachable.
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
              result={result}
              earnings={earnings}
              period={period}
              onPeriod={setPeriod}
              periodLoading={earningsQuery.isPlaceholderData}
              payouts={payouts}
              method={method}
              viewerId={viewerId}
              requesting={request.isPending}
              onRequest={requestPayout}
              onTab={setTab}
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
              onHistory={() => setTab('history')}
            />
          )}
        </TabsContent>
        <TabsContent value="history">
          <PayoutHistoryTab payouts={payouts} />
        </TabsContent>
        <TabsContent value="methods">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <IbanCard viewerId={viewerId} method={method} />
            <SettlementGuideCard minimumPayoutToman={minimumPayoutToman} />
          </div>
        </TabsContent>
      </>
    )
  }

  /** The design's counts: payments on «فروش», payouts on «تاریخچه». */
  const tabCount = (value: Tab): number | null =>
    value === 'sales'
      ? (salesQuery.data?.pages[0]?.total ?? null)
      : value === 'history'
        ? (listQuery.data?.length ?? null)
        : null

  const needsIban = status !== null && !status.hasPayoutMethod
  const requestHint = status
    ? needsIban
      ? t('request.hintNeedsIban')
      : gateNote(status, t, formatMoney)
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
            {needsIban ? t('request.actionNeedsIban') : t('request.action')}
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
          if (isOneOf(TABS, value)) setTab(value)
        }}
        className="gap-6"
      >
        <TabsList
          aria-label={t('tabs.label')}
          className="no-scrollbar h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0"
        >
          {TABS.map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              className="group relative flex-none gap-2 rounded-none border-0 px-4 py-2.5 text-body font-normal text-muted-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:bg-foreground"
            >
              {t(`tabs.${value}`)}
              {tabCount(value) === null ? null : (
                <span className="rounded-sm bg-ink-900/4 px-1.5 py-0.5 text-caption font-semibold text-ink-500 group-data-[state=active]:bg-ink-900/8 group-data-[state=active]:text-foreground dark:bg-white/6 dark:text-ink-400 dark:group-data-[state=active]:bg-white/12">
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

/** The gate card's line (`PayoutsView.tsx:101-108`), from the refusal. */
function gateNote(
  status: WithdrawalStatus,
  t: Translate,
  formatMoney: FormatMoney
): string {
  switch (status.refusal) {
    case 'PAYOUTS_OPEN_PAYOUT':
      return t('gate.noteOpen')
    case 'PAYOUTS_METHOD_REQUIRED':
      return t('gate.noteMethod')
    case 'PAYOUTS_BELOW_MINIMUM':
      return t('gate.noteMinimum', {
        amount: formatMoney(status.minimumPayoutToman),
      })
    case null:
      return t('gate.noteBalance', { amount: formatMoney(status.balance) })
  }
}

function Overview({
  result,
  earnings,
  period,
  onPeriod,
  periodLoading,
  payouts,
  method,
  viewerId,
  requesting,
  onRequest,
  onTab,
}: {
  result: WithdrawalStatusResult
  earnings: EarningsSummary
  period: EarningsPeriod
  onPeriod: (period: EarningsPeriod) => void
  periodLoading: boolean
  payouts: readonly Payout[]
  method: PaymentMethod | null
  viewerId: number
  requesting: boolean
  onRequest: () => void
  onTab: (tab: Tab) => void
}) {
  const t = useTranslations('payouts')

  return (
    <div className="space-y-5">
      <Kpis
        earnings={earnings}
        status={result.kind === 'ready' ? result.status : null}
      />
      {result.kind === 'ready' ? (
        <GateCard
          status={result.status}
          method={method}
          requesting={requesting}
          onRequest={onRequest}
        />
      ) : (
        <EmptyState
          icon={<CreditCard strokeWidth={1.5} />}
          title={t('unavailable.title')}
          description={t('unavailable.body')}
        />
      )}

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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <PayoutHistoryTable
            rows={payouts.slice(0, PREVIEW_ROWS)}
            header={
              <div className="flex items-center justify-between border-b px-4 py-3.5">
                <h3 className="text-body font-semibold text-foreground">
                  {t('history.recent')}
                </h3>
                {payouts.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onTab('history')}
                    className="cursor-pointer text-label font-semibold text-link hover:underline"
                  >
                    {t('history.viewAll', { count: payouts.length })}
                  </button>
                ) : null}
              </div>
            }
            empty={
              <PayoutHistoryEmpty
                title={t('history.emptyTitle')}
                description={t('history.emptyBody')}
              />
            }
          />
        </div>
        <div className="space-y-4">
          <IbanCard viewerId={viewerId} method={method} />
        </div>
      </div>
    </div>
  )
}

/**
 * The design's four KPIs (`PayoutsView.tsx:650-710`), in its order. Gross
 * and MRR come from `GET /payouts/earnings`; the withdrawable balance and the
 * open payout from the withdrawal status, so the header button and these
 * cards read one answer. While the server has no payout settings (503) those
 * two are not shown — never as a zero — and the row is the other two.
 */
function Kpis({
  earnings,
  status,
}: {
  earnings: EarningsSummary
  status: WithdrawalStatus | null
}) {
  const t = useTranslations('payouts.kpi')
  const neutralIcon =
    'bg-ink-900/4 text-muted-foreground dark:bg-white/6 dark:text-ink-300'

  return (
    <div
      className={
        status
          ? 'grid grid-cols-2 gap-3.5 lg:grid-cols-4'
          : 'grid grid-cols-2 gap-3.5'
      }
    >
      <KpiCard
        label={t('gross')}
        icon={<ReportsIcon className="size-3.5" />}
        iconClassName={neutralIcon}
        amountToman={earnings.month.grossToman}
      />
      {status ? (
        <KpiCard
          label={t('available')}
          icon={<WalletIcon className="size-3.5" />}
          iconClassName="bg-brand-600/10 text-brand-600 dark:bg-brand-400/15 dark:text-brand-300"
          amountToman={status.balance}
          className="border-brand-600/35 bg-brand-50/25 dark:border-brand-400/35 dark:bg-brand-500/5"
          labelClassName="font-medium text-brand-700 dark:text-brand-300"
          valueClassName="text-brand-700 dark:text-brand-200"
          unitClassName="text-brand-600/75 dark:text-brand-300/75"
        />
      ) : null}
      <KpiCard
        label={t('mrr')}
        icon={<TrendingUp className="size-3.5" />}
        iconClassName={neutralIcon}
        amountToman={earnings.mrrToman}
      />
      {status ? (
        <KpiCard
          label={t('pending')}
          icon={<Clock className="size-3.5" />}
          iconClassName="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
          amountToman={status.openPayout?.amountToman ?? 0}
          valueClassName="text-amber-700 dark:text-amber-300"
        />
      ) : null}
    </div>
  )
}

function KpiCard({
  label,
  icon,
  iconClassName,
  amountToman,
  className,
  labelClassName = 'text-muted-foreground',
  valueClassName = 'text-foreground',
  unitClassName = 'text-muted-foreground',
}: {
  label: string
  icon: ReactNode
  iconClassName: string
  amountToman: number
  className?: string
  labelClassName?: string
  valueClassName?: string
  unitClassName?: string
}) {
  return (
    <Card className={cn('gap-0 p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn('text-label', labelClassName)}>{label}</p>
        <div
          className={cn(
            'flex size-7 items-center justify-center rounded-sm',
            iconClassName
          )}
          aria-hidden
        >
          {icon}
        </div>
      </div>
      <p
        className={cn(
          'numeric-price mt-2 text-title-sm font-bold',
          valueClassName
        )}
      >
        <Money
          amountToman={amountToman}
          unitClassName={cn('text-label font-medium', unitClassName)}
        />
      </p>
    </Card>
  )
}

/**
 * The request gate (`PayoutsView.tsx:712-752`), from the status alone. The
 * IBAN badge: «شبا تاییدشده» only with `verifiedAt` (set by back-office);
 * a saved, unverified IBAN — enough to request (Q-75) — reads «شبا ثبت‌شده»;
 * none reads the design's «نیازمند تایید شبا». The design's «تایید شماره
 * شبا» button is dropped (owner, FQ-44 (b), Q-75): there is no inquiry.
 */
function GateCard({
  status,
  method,
  requesting,
  onRequest,
}: {
  status: WithdrawalStatus
  method: PaymentMethod | null
  requesting: boolean
  onRequest: () => void
}) {
  const t = useTranslations('payouts')
  const formatMoney = useFormatMoney()
  const verified = method?.verifiedAt != null

  return (
    <Card className="flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-body font-semibold text-foreground">
            {t('gate.title')}
          </p>
          {!status.hasPayoutMethod ? (
            <Badge variant="amber">{t('gate.ibanRequired')}</Badge>
          ) : verified ? (
            <Badge variant="money">{t('gate.ibanVerified')}</Badge>
          ) : (
            <Badge variant="neutral">{t('gate.ibanSaved')}</Badge>
          )}
          <Badge variant="neutral">
            {t('gate.minimum', {
              amount: formatMoney(status.minimumPayoutToman),
            })}
          </Badge>
        </div>
        <p className="text-label leading-5 text-muted-foreground">
          {gateNote(status, t, formatMoney)}
        </p>
      </div>

      {status.refusal === null ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={requesting}
            onClick={onRequest}
          >
            {t('gate.withdraw', { amount: formatMoney(status.balance) })}
          </Button>
        </div>
      ) : null}
    </Card>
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

'use client'

import { CreditCard, ReceiptText, RotateCcw, Users, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

import { ErrorState } from '@/components/common/error-state'
import { Money } from '@/components/common/money'
import { SearchIcon } from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  useMembershipsQuery,
  useMembershipsSummaryQuery,
  usePaymentHistoryQuery,
} from '@/features/memberships/api/memberships-hooks'
import { CancelMembershipDialog } from '@/features/memberships/components/cancel-membership-dialog'
import {
  MembershipsEmpty,
  MembershipsGrid,
} from '@/features/memberships/components/membership-card'
import {
  PaymentsEmpty,
  PaymentsTable,
  type PaymentRow,
} from '@/features/memberships/components/payments-table'
import {
  filterMemberships,
  matchesPaymentSearch,
  pagesByTier,
} from '@/features/memberships/lib/filter-memberships'
import { DATE_FORMAT } from '@/features/memberships/lib/date-format'
import type {
  MembershipsSummary,
  SupporterMembership,
} from '@/features/memberships/types/memberships'
import { Link } from '@/i18n/navigation'
import { publicPageTitle } from '@/lib/page-name'
import { cn, isOneOf } from '@/lib/utils'

/** The design's three tabs, in its order (`SupporterPaymentsView.tsx:169-173`). */
const TABS = ['overview', 'memberships', 'history'] as const
type Tab = (typeof TABS)[number]

/** Cards and rows in the overview (`:214`, `:583`). */
const PREVIEW_CARDS = 4
const PREVIEW_ROWS = 5

/**
 * The filter values that exist in the data. The design also offers yearly,
 * tip and single-post types and a «ناموفق» status: yearly billing has no
 * basis in the schema (FQ-11/FQ-40), tips and single-post purchase are
 * deferred (FQ-13/FQ-31), and `GET /payouts/history` lists paid payments only.
 */
const TYPE_FILTERS = ['all', 'membership'] as const
const STATUS_FILTERS = ['all', 'paid'] as const
type TypeFilter = (typeof TYPE_FILTERS)[number]
type StatusFilter = (typeof STATUS_FILTERS)[number]

const TAB_TRIGGER =
  'group relative flex-none gap-2 rounded-none border-0 px-4 py-2.5 text-body font-normal text-muted-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:bg-foreground'

/**
 * My memberships and payments, the supporter side (FE-SUP-01; presentation
 * `SupporterPaymentsView.tsx` @ `cfc9734`). Lists come from
 * `GET /subscription/memberships?context=memberships` and `GET /payouts/history`;
 * every money figure is the server's (the summary's SQL sum, each row's
 * stored amount). Not built: CSV export and row selection (FQ-44 (d)), the
 * «کل پرداخت‌های موفق» card (a client-side sum; no server total exists).
 */
export function SupporterPaymentsView({ viewerId }: { viewerId: number }) {
  const t = useTranslations('memberships')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const [tab, setTab] = useState<Tab>('overview')
  const [membershipSearch, setMembershipSearch] = useState('')
  const [toCancel, setToCancel] = useState<SupporterMembership | null>(null)

  const listQuery = useMembershipsQuery(viewerId)
  const summaryQuery = useMembershipsSummaryQuery(viewerId)
  const historyQuery = usePaymentHistoryQuery(viewerId)
  const queries = [listQuery, summaryQuery, historyQuery]

  const all = listQuery.data?.items ?? []
  // The design lists active memberships; a cancelled one leaves the list
  // (its `handleCancelMembership`), and an expired one is over.
  const memberships = all.filter((item) => item.status === 'active')
  const pages = pagesByTier(all)
  const formatDate = (iso: string) =>
    format.dateTime(new Date(iso), DATE_FORMAT)
  const paymentRows: PaymentRow[] = (historyQuery.data ?? []).map((payment) => {
    const page = payment.tierId === null ? undefined : pages.get(payment.tierId)
    return {
      id: payment.id,
      date: formatDate(payment.paidAt ?? payment.createdAt),
      pageName: page ? (publicPageTitle(page)?.name ?? null) : null,
      amountToman: payment.amountToman,
      trackingCode: payment.trackingCode,
    }
  })

  const tabCount = (value: Tab): number | null =>
    value === 'memberships'
      ? listQuery.data
        ? memberships.length
        : null
      : value === 'history'
        ? (historyQuery.data?.length ?? null)
        : null

  let body: ReactNode
  if (queries.some((query) => query.isPending)) {
    body = <ViewSkeleton />
  } else if (!listQuery.data || !summaryQuery.data || !historyQuery.data) {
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
    const summary = summaryQuery.data
    const filtered = filterMemberships(memberships, membershipSearch)
    const searching = membershipSearch.trim() !== ''
    body = (
      <>
        <TabsContent value="overview" className="space-y-6">
          <OverviewKpis summary={summary} paymentCount={paymentRows.length} />
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-body-lg font-semibold text-foreground">
                {t('overview.myMemberships')}
              </h2>
              {memberships.length > 0 ? (
                <LinkButton onClick={() => setTab('memberships')}>
                  {t('overview.manageAll', {
                    count: format.number(memberships.length),
                  })}
                </LinkButton>
              ) : null}
            </div>
            <MembershipsGrid
              items={memberships.slice(0, PREVIEW_CARDS)}
              empty={
                <MembershipsEmpty
                  filtered={false}
                  onClearSearch={() => setMembershipSearch('')}
                />
              }
              onCancel={setToCancel}
            />
          </div>
          <PaymentsTable
            rows={paymentRows.slice(0, PREVIEW_ROWS)}
            header={
              <div className="flex items-center justify-between border-b px-4 py-3.5">
                <h3 className="text-body font-semibold text-foreground">
                  {t('overview.recent')}
                </h3>
                {paymentRows.length > 0 ? (
                  <LinkButton onClick={() => setTab('history')}>
                    {t('overview.viewAll', {
                      count: format.number(paymentRows.length),
                    })}
                  </LinkButton>
                ) : null}
              </div>
            }
            empty={<NoPayments />}
          />
        </TabsContent>

        <TabsContent value="memberships" className="space-y-4">
          {memberships.length > 0 ? (
            <SearchField
              value={membershipSearch}
              onChange={setMembershipSearch}
              placeholder={t('search.memberships')}
              className="max-w-md"
            />
          ) : null}
          <MembershipsGrid
            items={filtered}
            empty={
              <MembershipsEmpty
                filtered={memberships.length > 0 && searching}
                onClearSearch={() => setMembershipSearch('')}
              />
            }
            onCancel={setToCancel}
          />
        </TabsContent>

        <TabsContent value="history">
          <HistoryTab rows={paymentRows} />
        </TabsContent>
      </>
    )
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
          <Button asChild>
            <Link href="/explore">{t('discoverNew')}</Link>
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
        <TabsList
          aria-label={t('tabs.label')}
          className="no-scrollbar h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0"
        >
          {TABS.map((value) => {
            const count = tabCount(value)
            return (
              <TabsTrigger key={value} value={value} className={TAB_TRIGGER}>
                {t(`tabs.${value}`)}
                {count === null ? null : (
                  <span className="rounded-sm bg-ink-900/4 px-1.5 py-0.5 text-caption font-semibold text-ink-500 group-data-[state=active]:bg-ink-900/8 group-data-[state=active]:text-foreground dark:bg-white/6 dark:text-ink-400 dark:group-data-[state=active]:bg-white/12">
                    {format.number(count)}
                  </span>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>
        {body}
      </Tabs>

      <CancelMembershipDialog
        viewerId={viewerId}
        membership={toCancel}
        onClose={() => setToCancel(null)}
      />
    </div>
  )
}

/** The design's text-link buttons («مدیریت همه», «مشاهده همه»). */
function LinkButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer text-label font-semibold text-link hover:underline"
    >
      {children}
    </button>
  )
}

/**
 * The KPI row (`:503-561`) without «کل پرداخت‌های موفق»: that card sums the
 * payments on the client, and no route returns the total.
 */
function OverviewKpis({
  summary,
  paymentCount,
}: {
  summary: MembershipsSummary
  paymentCount: number
}) {
  const t = useTranslations('memberships.kpi')
  const format = useFormatter()
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
      <Card className="gap-0 border-brand-600/35 bg-brand-50/25 p-4 dark:border-brand-400/35 dark:bg-brand-500/5">
        <KpiHead
          label={t('monthlyTotal')}
          labelClassName="font-medium text-brand-700 dark:text-brand-300"
          icon={<CreditCard className="size-3.5" aria-hidden />}
          iconClassName="bg-brand-600/10 text-brand-600 dark:bg-brand-400/15 dark:text-brand-300"
        />
        <p className="mt-2 text-title-sm font-bold text-brand-700 tabular-nums dark:text-brand-200">
          <Money
            amountToman={summary.activeTotalToman}
            unitClassName="text-label font-medium text-brand-600/75 dark:text-brand-300/75"
          />
        </p>
      </Card>
      <Card className="gap-0 p-4">
        <KpiHead
          label={t('activeCount')}
          icon={<Users className="size-3.5" aria-hidden />}
          iconClassName="bg-ink-900/4 text-ink-600 dark:bg-white/6 dark:text-ink-300"
        />
        <p className="mt-2 text-title-sm font-bold text-foreground tabular-nums">
          {format.number(summary.activeCount)}{' '}
          <span className="text-label font-medium text-ink-500">
            {t('activeUnit')}
          </span>
        </p>
      </Card>
      <Card className="gap-0 p-4">
        <KpiHead
          label={t('successful')}
          icon={<ReceiptText className="size-3.5" aria-hidden />}
          iconClassName="bg-money-50 text-money-700 dark:bg-money-500/15 dark:text-money-300"
        />
        <p className="mt-2 text-title-sm font-bold text-foreground tabular-nums">
          {format.number(paymentCount)}{' '}
          <span className="text-label font-medium text-ink-500">
            {t('successfulOf', { total: format.number(paymentCount) })}
          </span>
        </p>
      </Card>
    </div>
  )
}

function KpiHead({
  label,
  labelClassName = 'text-muted-foreground',
  icon,
  iconClassName,
}: {
  label: string
  labelClassName?: string
  icon: ReactNode
  iconClassName: string
}) {
  return (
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
  )
}

function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}) {
  const t = useTranslations('memberships.search')
  return (
    <div className={cn('relative', className)}>
      <SearchIcon className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-ink-400" />
      <Input
        type="text"
        inputSize="sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        className="ps-9.5 pe-9"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('clear')}
          className="absolute inset-y-0 end-3 my-auto flex size-5 cursor-pointer items-center justify-center rounded-sm text-ink-400 hover:bg-ink-900/5 hover:text-ink-700 dark:hover:bg-white/10"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}

/** None yet (`:310-340`): the design's call to discover creators. */
function NoPayments() {
  const t = useTranslations('memberships')
  return (
    <PaymentsEmpty
      title={t('history.emptyTitle')}
      description={t('history.emptyBody')}
      action={
        <Button asChild size="sm">
          <Link href="/explore">{t('discover')}</Link>
        </Button>
      }
    />
  )
}

/** The history tab (`:619-719`): search, type and status, then the table. */
function HistoryTab({ rows }: { rows: readonly PaymentRow[] }) {
  const t = useTranslations('memberships')
  const [search, setSearch] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')

  const filtering = search !== '' || type !== 'all' || status !== 'all'
  const clear = () => {
    setSearch('')
    setType('all')
    setStatus('all')
  }
  // Every listed payment is a paid membership payment, so the two selects
  // keep every row; the search reads what each row shows.
  const filtered = rows.filter((row) =>
    matchesPaymentSearch(search, [
      row.pageName ?? t('history.unknownPage'),
      row.trackingCode,
      row.date,
      t('history.typeMembership'),
    ])
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('search.history')}
          className="max-w-md flex-1"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={type}
            onValueChange={(value) => {
              if (isOneOf(TYPE_FILTERS, value)) setType(value)
            }}
          >
            <SelectTrigger
              aria-label={t('history.typeFilter')}
              className="w-40"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('history.typeAll')}</SelectItem>
              <SelectItem value="membership">
                {t('history.typeMembership')}
              </SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={status}
            onValueChange={(value) => {
              if (isOneOf(STATUS_FILTERS, value)) setStatus(value)
            }}
          >
            <SelectTrigger
              aria-label={t('history.statusFilter')}
              className="w-36"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('history.statusAll')}</SelectItem>
              <SelectItem value="paid">{t('history.paid')}</SelectItem>
            </SelectContent>
          </Select>
          {filtering ? (
            <button
              type="button"
              onClick={clear}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-2 text-label font-medium text-link hover:bg-brand-50 dark:hover:bg-brand-500/10"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {t('history.clear')}
            </button>
          ) : null}
        </div>
      </div>

      <PaymentsTable
        rows={filtered}
        empty={
          rows.length === 0 ? (
            <NoPayments />
          ) : (
            <PaymentsEmpty
              title={t('history.noMatchTitle')}
              description={t('history.noMatchBody')}
              action={
                filtering ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={clear}
                  >
                    {t('history.clearFilters')}
                  </Button>
                ) : null
              }
            />
          )
        }
      />
    </div>
  )
}

function ViewSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-48" />
    </div>
  )
}

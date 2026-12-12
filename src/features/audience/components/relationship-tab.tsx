'use client'

import {
  Ban,
  Eye,
  MoreVertical,
  RotateCcw,
  SlidersHorizontal,
  Unlock,
  Users,
  X,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ErrorState } from '@/components/common/error-state'
import { Money } from '@/components/common/money'
import { SearchIcon } from '@/components/icons/app-icons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useAudienceListQuery,
  useAudienceSummaryQuery,
} from '@/features/audience/api/audience-hooks'
import {
  AudienceFilterDialog,
  TierLabel,
  type TierOption,
} from '@/features/audience/components/audience-filter-dialog'
import { MemberIdentity } from '@/features/audience/components/member-identity'
import { PlanBadge } from '@/features/audience/components/plan-badge'
import { useDebouncedValue } from '@/features/audience/hooks/use-debounced-value'
import {
  activeChip,
  applyChip,
  CHIPS,
  filterCount,
  NO_FILTERS,
  type FilterValues,
} from '@/features/audience/lib/audience-filters'
import { canBlock } from '@/features/audience/lib/can-block'
import { SEARCH_MAX } from '@/features/audience/schemas/audience'
import {
  AUDIENCE_SORTS,
  type AudienceMember,
  type AudienceSort,
  type AudienceSummary,
  type MemberIdentity as Identity,
} from '@/features/audience/types/audience'
import { cn, isOneOf } from '@/lib/utils'

/**
 * The relationship tab (presentation `AudienceView.tsx:2125-2512` @
 * `cfc9734`). Every figure, filter and sort is the server's
 * (`GET /subscription/audience`, `/audience/summary`); nothing is summed or
 * filtered here. Not built: the email column and email search (FQ-45 (a)),
 * row selection and the broadcast message, CSV export, the benefits button
 * and gift (features off) and "private message" (the front-end has no chat
 * screen yet). The contact detail dialog is `member-detail-dialog.tsx`,
 * opened from the row menu and a click on the person (FE-AUD-02).
 */
export function RelationshipTab({
  viewerId,
  tiers,
  onBlock,
  onUnblock,
  onDetails,
}: {
  viewerId: number
  tiers: readonly TierOption[]
  onBlock: (member: Identity) => void
  onUnblock: (member: Identity) => void
  onDetails: (row: AudienceMember) => void
}) {
  const t = useTranslations('audience')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const [search, setSearch] = useState('')
  const [values, setValues] = useState<FilterValues>(NO_FILTERS)
  const [sort, setSort] = useState<AudienceSort>('ltv')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const q = useDebouncedValue(search.trim())

  const summaryQuery = useAudienceSummaryQuery(viewerId)
  const listQuery = useAudienceListQuery(viewerId, { ...values, q, sort })

  const chip = activeChip(values)
  const count = filterCount(values)
  const filtered = search.trim() !== '' || count > 0

  function clearAll() {
    setSearch('')
    setValues(NO_FILTERS)
    setSort('ltv')
    toast.info(t('filters.cleared'))
  }

  if (summaryQuery.isPending || listQuery.isPending) {
    return <RelationshipSkeleton />
  }
  // Only a failed first read is the error screen; a failed "load more" or
  // background refetch keeps the rows and says so inline.
  if (!summaryQuery.data || !listQuery.data) {
    return (
      <ErrorState
        title={t('loadError.title')}
        description={t('loadError.body')}
        action={
          <Button
            type="button"
            disabled={summaryQuery.isFetching || listQuery.isFetching}
            onClick={() => {
              if (summaryQuery.isError) void summaryQuery.refetch()
              if (listQuery.isError) void listQuery.refetch()
            }}
          >
            {tCommon('retry')}
          </Button>
        }
      />
    )
  }

  const pages = listQuery.data.pages
  const rows = pages.flatMap((page) => page.items)
  const total = pages[0]?.total ?? 0

  return (
    <>
      <Kpis summary={summaryQuery.data} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-lg flex-1">
          <SearchIcon className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-ink-400" />
          <Input
            type="text"
            value={search}
            maxLength={SEARCH_MAX}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={t('search.placeholder')}
            placeholder={t('search.placeholder')}
            className="ps-9.5 pe-9"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t('search.clear')}
              title={t('search.clear')}
              className="absolute inset-y-0 end-3 my-auto flex size-4 cursor-pointer items-center justify-center rounded-full text-ink-400 hover:text-ink-700 dark:hover:text-white"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 mb-2.5 border-t pt-2">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label={t('filters.chipsLabel')}
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-label font-semibold transition-all',
                count > 0
                  ? 'border-brand-600 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'border-input bg-card text-ink-800 hover:border-ink-900/25 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-white/5'
              )}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden />
              {t('filters.button')}
              {count > 0 ? (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-micro font-semibold text-white">
                  {format.number(count)}
                </span>
              ) : null}
            </button>

            {CHIPS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={chip === value}
                onClick={() => setValues(applyChip(values, value))}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-2 text-label font-semibold transition-colors',
                  chip === value
                    ? 'bg-inverse text-inverse-foreground'
                    : 'border bg-card text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-white/5'
                )}
              >
                {t(`chips.${value}`)}
              </button>
            ))}

            {filtered || sort !== 'ltv' ? (
              <button
                type="button"
                onClick={clearAll}
                className="flex cursor-pointer items-center gap-1 px-2 py-1 text-label font-medium text-link hover:underline"
              >
                <RotateCcw className="size-3" aria-hidden />
                {t('filters.clear')}
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={
                values.tierId === undefined ? 'all' : String(values.tierId)
              }
              onValueChange={(value) =>
                setValues({
                  ...values,
                  tierId:
                    value === 'all'
                      ? undefined
                      : value === 'none'
                        ? 'none'
                        : Number(value),
                })
              }
            >
              <SelectTrigger aria-label={t('plan.label')} className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('plan.all')}</SelectItem>
                {tiers.map((tier) => (
                  <SelectItem key={tier.id} value={String(tier.id)}>
                    <TierLabel tier={tier} />
                  </SelectItem>
                ))}
                <SelectItem value="none">{t('plan.none')}</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={sort}
              onValueChange={(value) => {
                if (isOneOf(AUDIENCE_SORTS, value)) setSort(value)
              }}
            >
              <SelectTrigger aria-label={t('sort.label')} className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AUDIENCE_SORTS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`sort.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between text-label text-muted-foreground">
        <span aria-live="polite">
          {t('showing', { shown: rows.length, total })}
        </span>
      </div>

      <Card
        className={cn(
          'gap-0 overflow-hidden py-0 shadow-xs transition-opacity',
          listQuery.isPlaceholderData && 'opacity-60'
        )}
        aria-busy={listQuery.isPlaceholderData}
      >
        {rows.length > 0 ? (
          <AudienceTable
            rows={rows}
            onBlock={onBlock}
            onUnblock={onUnblock}
            onDetails={onDetails}
          />
        ) : filtered ? (
          <TableNote
            icon={<SearchIcon className="size-9" />}
            title={t('noMatch.title')}
            body={t('noMatch.body')}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearAll}
              >
                {t('filters.clear')}
              </Button>
            }
          />
        ) : (
          <TableNote
            icon={<Users className="size-9" />}
            title={t('empty.title')}
            body={t('empty.body')}
          />
        )}
      </Card>

      {listQuery.hasNextPage ? (
        <div className="mt-4 flex flex-col items-center gap-2">
          {listQuery.isFetchNextPageError ? (
            <p role="alert" className="text-label text-destructive">
              {t('loadMoreFailed')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={listQuery.isFetchingNextPage}
            onClick={() => void listQuery.fetchNextPage()}
          >
            {listQuery.isFetchingNextPage ? t('loadingMore') : t('loadMore')}
          </Button>
        </div>
      ) : null}

      <AudienceFilterDialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        values={values}
        onApply={setValues}
        tiers={tiers}
      />
    </>
  )
}

/**
 * The four KPIs (`:2128-2176`) from the summary. Sub-lines kept where true;
 * «اشتراک فعال + خرید تکی + انعام» is «اشتراک فعال» (single-post purchase and
 * tips are out of scope) and «مجموع درآمد حاصل از اعضای فعلی» names what the
 * server sums: net of every paid payment, all time (FQ-45 (b)).
 */
function Kpis({ summary }: { summary: AudienceSummary }) {
  const t = useTranslations('audience.kpi')
  const format = useFormatter()
  const rate = summary.churn.ratePercent

  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Kpi
        label={t('paying')}
        value={t('people', { count: summary.payingCount })}
        sub={t('payingSub')}
      />
      <Kpi
        label={t('ltv')}
        value={<Money amountToman={summary.totalLtvToman} />}
        sub={t('ltvSub')}
      />
      <Kpi
        label={t('churn')}
        value={
          rate === null
            ? '—'
            : t('churnValue', {
                rate: format.number(Number(rate), {
                  maximumFractionDigits: 2,
                }),
              })
        }
        sub={t('churnSub', {
          lapsed: summary.churn.lapsed,
          base: summary.churn.base,
        })}
      />
      <Kpi
        label={t('average')}
        value={
          summary.averageLtvToman === null ? (
            '—'
          ) : (
            <Money amountToman={summary.averageLtvToman} />
          )
        }
        sub={t('averageSub')}
      />
    </div>
  )
}

function Kpi({
  label,
  value,
  sub,
}: {
  label: string
  value: ReactNode
  sub: string
}) {
  return (
    <Card className="gap-0 p-4">
      <p className="text-label text-muted-foreground">{label}</p>
      <p className="numeric-price mt-1 text-title-sm font-bold text-foreground">
        {value}
      </p>
      <p className="mt-0.5 text-label text-muted-foreground">{sub}</p>
    </Card>
  )
}

function AudienceTable({
  rows,
  onBlock,
  onUnblock,
  onDetails,
}: {
  rows: readonly AudienceMember[]
  onBlock: (member: Identity) => void
  onUnblock: (member: Identity) => void
  onDetails: (row: AudienceMember) => void
}) {
  const t = useTranslations('audience')
  const format = useFormatter()

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-start text-label">
        <thead>
          <tr className="border-b bg-muted/50 text-label text-muted-foreground">
            <th className="px-4 py-3.5 text-start font-semibold">
              {t('columns.user')}
            </th>
            <th className="px-4 py-3.5 text-start font-semibold">
              {t('columns.plan')}
            </th>
            <th className="px-4 py-3.5 text-start font-semibold">
              {t('columns.amount')}
            </th>
            <th className="px-4 py-3.5 text-start font-semibold">
              {t('columns.ltv')}
            </th>
            <th className="px-4 py-3.5 text-start font-semibold">
              {t('columns.joined')}
            </th>
            <th className="w-12 px-4 py-3.5 text-start font-semibold">
              {t('columns.actions')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr
              key={row.member.id}
              className={cn(
                'transition-colors',
                row.blocked
                  ? 'bg-red-50/30 dark:bg-red-500/10'
                  : 'hover:bg-muted/50'
              )}
            >
              <td className="px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => onDetails(row)}
                  className="group cursor-pointer text-start"
                >
                  <MemberIdentity
                    member={row.member}
                    nameClassName="transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-400"
                    badge={
                      row.blocked ? (
                        <Badge variant="red">{t('status.blocked')}</Badge>
                      ) : null
                    }
                  />
                </button>
              </td>
              <td className="px-4 py-3.5">
                <PlanBadge row={row} />
              </td>
              <td className="numeric-price px-4 py-3.5 font-medium whitespace-nowrap text-foreground">
                {row.priceToman !== null && row.priceToman > 0 ? (
                  <>
                    <Money amountToman={row.priceToman} /> {t('perMonth')}
                  </>
                ) : (
                  '—'
                )}
              </td>
              <td className="numeric-price px-4 py-3.5 font-semibold whitespace-nowrap text-foreground">
                <Money amountToman={row.ltvToman} />
              </td>
              <td className="numeric px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                {format.dateTime(new Date(row.joinedAt), {
                  dateStyle: 'short',
                })}
              </td>
              <td className="px-4 py-3.5">
                <RowMenu
                  row={row}
                  onBlock={onBlock}
                  onUnblock={onUnblock}
                  onDetails={onDetails}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * The row menu (`:2514-2606`), with what the back-end can do: the contact
 * details, then unblock a blocked person or block someone who can be blocked
 * (Q-25). A lapsed member who no longer follows cannot be blocked (FQ-46 (b))
 * and is offered the details only.
 */
function RowMenu({
  row,
  onBlock,
  onUnblock,
  onDetails,
}: {
  row: AudienceMember
  onBlock: (member: Identity) => void
  onUnblock: (member: Identity) => void
  onDetails: (row: AudienceMember) => void
}) {
  const t = useTranslations('audience')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={t('columns.actions')}
          title={t('columns.actions')}
          className="rounded-sm"
        >
          <MoreVertical className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          onSelect={() => onDetails(row)}
          className="text-label font-medium"
        >
          <Eye className="size-3.5 text-ink-500" aria-hidden />
          {t('rowMenu.details')}
        </DropdownMenuItem>
        {row.blocked || canBlock(row) ? <DropdownMenuSeparator /> : null}
        {row.blocked ? (
          <DropdownMenuItem
            onSelect={() => onUnblock(row.member)}
            className="text-label font-medium text-money-700 dark:text-money-300"
          >
            <Unlock className="size-3.5 text-money-600" aria-hidden />
            {t('rowMenu.unblock')}
          </DropdownMenuItem>
        ) : canBlock(row) ? (
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => onBlock(row.member)}
            className="text-label font-medium"
          >
            <Ban className="size-3.5" aria-hidden />
            {t('rowMenu.block')}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The table's empty and no-match states (`:2457-2495`). */
function TableNote({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="text-ink-300 dark:text-ink-600" aria-hidden>
        {icon}
      </div>
      <p className="text-body font-semibold text-foreground">{title}</p>
      <p className="max-w-xs text-label leading-6 text-muted-foreground">
        {body}
      </p>
      {action}
    </div>
  )
}

function RelationshipSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-10" />
      <Skeleton className="h-64" />
    </div>
  )
}

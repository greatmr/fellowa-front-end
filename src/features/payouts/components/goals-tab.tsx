'use client'

import { Edit3, Plus, SearchIcon, Target, X } from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { Money, useFormatMoney } from '@/components/common/money'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebouncedValue } from '@/features/audience'
import {
  GOALS_QUERY_MAX,
  GOAL_STATUSES,
  GoalDialog,
  goalProgressPercent,
  useGoalsListQuery,
  useGoalsSummaryQuery,
  type CreatorGoal,
  type CreatorGoalStatus,
  type GoalsSummary,
} from '@/features/creator-page'
import { GoalDetailDialog } from '@/features/payouts/components/goal-detail-dialog'
import {
  GOAL_STATUS_BADGE,
  GOAL_STATUS_BAR,
} from '@/features/payouts/lib/goal-status'
import { ReportsError } from '@/features/payouts/components/report-states'
import { AliasRequiredNotice } from '@/features/tiers'
import { cn } from '@/lib/utils'

type Filter = 'all' | CreatorGoalStatus

/**
 * «اهداف» (FE-RPT-04; presentation `PayoutsView.tsx:2514-2814` @ `4de7f73`):
 * the page's goals with their history, from `GET /user/goals[/summary]`;
 * search and the status chips filter on the server. Not built: supporters per
 * goal (no payment is linked to one, FQ-39), CSV export (FQ-59).
 */
export function GoalsTab({
  viewerId,
  noPage,
}: {
  viewerId: number
  noPage: boolean
}) {
  return <Goals viewerId={viewerId} noPage={noPage} />
}

function Goals({ viewerId, noPage }: { viewerId: number; noPage: boolean }) {
  const t = useTranslations('payouts.goals')
  const tReports = useTranslations('payouts')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [detail, setDetail] = useState<CreatorGoal | null>(null)
  // A counter per opening, so each mounts a fresh form.
  const [form, setForm] = useState<{
    key: number
    open: boolean
    goal: CreatorGoal | null
  }>({ key: 0, open: false, goal: null })
  const q = useDebouncedValue(search.trim())

  const summaryQuery = useGoalsSummaryQuery(viewerId)
  const listQuery = useGoalsListQuery(
    viewerId,
    filter === 'all' ? undefined : filter,
    q
  )
  const summary = summaryQuery.data
  const items = listQuery.data?.pages.flatMap((page) => page.items)

  const openForm = (goal: CreatorGoal | null) =>
    setForm((state) => ({ key: state.key + 1, open: true, goal }))
  const showAll = () => {
    setSearch('')
    setFilter('all')
  }

  if (!summary) {
    return summaryQuery.isError ? (
      <ReportsError
        retrying={summaryQuery.isFetching}
        onRetry={() => void summaryQuery.refetch()}
      />
    ) : (
      <GoalsSkeleton />
    )
  }

  const hasGoals = summary.total > 0

  return (
    <div className="space-y-5">
      {noPage ? (
        <AliasRequiredNotice
          returnTo="/payouts"
          body={tReports('pageRequired')}
        />
      ) : null}
      <GoalKpis summary={summary} />

      <Card className="gap-0 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-400"
            />
            <Input
              type="text"
              value={search}
              maxLength={GOALS_QUERY_MAX}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t('searchPlaceholder')}
              placeholder={t('searchPlaceholder')}
              className="ps-9.5 pe-9 text-body-sm font-medium md:text-body-sm"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={t('clearSearch')}
                className="absolute inset-y-0 end-3 my-auto flex size-5 cursor-pointer items-center justify-center text-ink-400 hover:text-ink-600 dark:hover:text-white"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="dark" onClick={() => openForm(null)}>
              <Plus className="size-4" aria-hidden />
              {t('create')}
            </Button>
          </div>
        </div>

        <div
          role="group"
          aria-label={t('filterLabel')}
          className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3"
        >
          <span className="text-label font-medium text-muted-foreground">
            {t('filterLabel')}
          </span>
          {(['all', ...GOAL_STATUSES] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                'numeric cursor-pointer rounded-md px-3 py-1.5 text-label font-semibold transition-colors',
                filter === value
                  ? 'bg-inverse text-inverse-foreground'
                  : 'bg-ink-100/70 text-muted-foreground hover:bg-ink-100 dark:bg-white/5 dark:hover:bg-white/10'
              )}
            >
              {t('chip', {
                label: value === 'all' ? t('all') : t(`status.${value}`),
                count:
                  value === 'all' ? summary.total : summary.byStatus[value],
              })}
            </button>
          ))}
        </div>
      </Card>

      {!items && listQuery.isError ? (
        <ReportsError
          retrying={listQuery.isFetching}
          onRetry={() => void listQuery.refetch()}
        />
      ) : (
        <Card className="gap-0 overflow-hidden py-0 shadow-2xs">
          {!items ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex size-11 items-center justify-center rounded-md border border-ink-900/8 bg-ink-50/70 text-ink-400 dark:border-white/10 dark:bg-white/5">
                <Target className="size-5" aria-hidden />
              </div>
              <p className="mt-3 text-body font-semibold text-foreground">
                {hasGoals ? t('noMatchTitle') : t('emptyTitle')}
              </p>
              <p className="mt-1 max-w-sm text-label text-muted-foreground">
                {hasGoals ? t('noMatchBody') : t('emptyBody')}
              </p>
              {hasGoals ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={showAll}
                  className="mt-4"
                >
                  {t('showAll')}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="dark"
                  size="sm"
                  onClick={() => openForm(null)}
                  className="mt-4"
                >
                  {t('createFirst')}
                </Button>
              )}
            </div>
          ) : (
            <div
              className={cn(
                'overflow-x-auto transition-opacity',
                listQuery.isPlaceholderData && 'opacity-60'
              )}
              aria-busy={listQuery.isPlaceholderData}
            >
              <table className="w-full text-start text-label">
                <thead>
                  <tr className="border-b bg-muted/50 text-label text-muted-foreground">
                    <th className="py-3.5 ps-4 pe-3 text-start font-semibold">
                      {t('columns.title')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('columns.status')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('columns.progress')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('columns.dates')}
                    </th>
                    <th className="py-3.5 ps-3 pe-4 text-end font-semibold">
                      {t('columns.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((goal) => (
                    <GoalRow
                      key={goal.id}
                      goal={goal}
                      onDetails={() => setDetail(goal)}
                      onEdit={() => openForm(goal)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {listQuery.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {listQuery.isFetchNextPageError ? (
            <p role="alert" className="text-label text-destructive">
              {t('loadMoreFailed')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={
              listQuery.isFetchingNextPage || listQuery.isPlaceholderData
            }
            onClick={() => void listQuery.fetchNextPage()}
          >
            {listQuery.isFetchingNextPage ? t('loadingMore') : t('loadMore')}
          </Button>
        </div>
      ) : null}

      <GoalDetailDialog
        viewerId={viewerId}
        goal={detail}
        onChange={setDetail}
        onClose={() => setDetail(null)}
        onEdit={(goal) => {
          setDetail(null)
          openForm(goal)
        }}
      />

      {form.key > 0 ? (
        <GoalDialog
          key={form.key}
          viewerId={viewerId}
          goal={form.goal}
          open={form.open}
          onClose={() => setForm((state) => ({ ...state, open: false }))}
          asHistory
        />
      ) : null}
    </div>
  )
}

/** `PayoutsView.tsx:2517-2561`, without «کل حامیان اهداف» (no data). */
function GoalKpis({ summary }: { summary: GoalsSummary }) {
  const t = useTranslations('payouts.goals.kpi')
  const formatMoney = useFormatMoney()
  const { byStatus } = summary

  const cards = [
    {
      label: t('total'),
      value: t('count', { count: summary.total }),
      note: t('totalNote', {
        active: byStatus.active,
        completed: byStatus.completed,
      }),
    },
    {
      label: t('raised'),
      value: <Money amountToman={summary.raisedTotalToman} />,
      note: t('raisedNote', {
        target: formatMoney(summary.targetTotalToman),
      }),
    },
    {
      label: t('closed'),
      // Two counts added, no money.
      value: t('count', { count: byStatus.ended + byStatus.canceled }),
      note: t('closedNote', {
        ended: byStatus.ended,
        canceled: byStatus.canceled,
      }),
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
      {cards.map((card) => (
        <Card key={card.label} className="gap-0 p-4">
          <p className="text-label text-muted-foreground">{card.label}</p>
          <p className="numeric-price mt-1.5 text-xl font-bold text-foreground">
            {card.value}
          </p>
          <p className="numeric-price mt-0.5 text-label text-ink-500 dark:text-ink-400">
            {card.note}
          </p>
        </Card>
      ))}
    </div>
  )
}

/** One table row (`PayoutsView.tsx:2706-2806`). */
function GoalRow({
  goal,
  onDetails,
  onEdit,
}: {
  goal: CreatorGoal
  onDetails: () => void
  onEdit: () => void
}) {
  const t = useTranslations('payouts.goals')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const percent = goalProgressPercent(goal)
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'short' })

  return (
    <tr className="transition-colors hover:bg-muted/50">
      <td className="py-3.5 ps-4 pe-3">
        <div className="flex items-center gap-3">
          {goal.imageUrl ? (
            <Image
              src={goal.imageUrl}
              alt={goal.title}
              width={112}
              height={80}
              unoptimized
              className="h-10 w-14 shrink-0 rounded-sm border border-ink-900/10 object-cover dark:border-white/10"
            />
          ) : (
            <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-sm border border-ink-900/10 bg-ink-50 text-muted-foreground dark:border-white/10 dark:bg-white/4">
              <Target className="size-4" aria-hidden />
            </div>
          )}
          <div className="max-w-xs min-w-0">
            <p className="truncate font-semibold text-foreground">
              {goal.title}
            </p>
            <p className="mt-0.5 truncate text-caption text-ink-500 dark:text-ink-400">
              {goal.description || t('defaultSubtitle')}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3.5">
        <Badge variant={GOAL_STATUS_BADGE[goal.status]}>
          {t(`status.${goal.status}`)}
        </Badge>
      </td>
      <td className="min-w-50 px-3 py-3.5">
        <div className="numeric-price flex items-center justify-between gap-2 text-caption">
          <span className="font-semibold whitespace-nowrap text-foreground">
            <Money amountToman={goal.raisedAmount} />
          </span>
          <span className="whitespace-nowrap text-ink-500 dark:text-ink-400">
            {t('progress', {
              target: formatMoney(goal.targetAmount),
              percent: format.number(percent / 100, { style: 'percent' }),
            })}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-white/10">
          <div
            className={cn('h-full rounded-full', GOAL_STATUS_BAR[goal.status])}
            style={{
              width: `${Math.max(goal.raisedAmount > 0 ? 4 : 0, percent)}%`,
            }}
          />
        </div>
      </td>
      <td className="numeric px-3 py-3.5 text-caption whitespace-nowrap text-ink-500 dark:text-ink-400">
        <p>{t('started', { date: day(goal.createdAt) })}</p>
        {goal.endedAt ? (
          <p className="mt-0.5">{t('endedOn', { date: day(goal.endedAt) })}</p>
        ) : null}
      </td>
      <td className="py-3.5 ps-3 pe-4 text-end">
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDetails}
            className="h-8 px-2.5 text-label"
          >
            {t('details')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onEdit}
            aria-label={t('editLabel', { title: goal.title })}
            className="h-8 w-8 p-0"
          >
            <Edit3 className="size-3.5" aria-hidden />
          </Button>
        </div>
      </td>
    </tr>
  )
}

function GoalsSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
    </div>
  )
}

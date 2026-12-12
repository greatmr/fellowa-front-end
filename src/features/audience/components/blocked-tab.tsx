'use client'

import { Ban, Check, ShieldAlert, Unlock, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { ErrorState } from '@/components/common/error-state'
import { SearchIcon } from '@/components/icons/app-icons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useBlockedListQuery } from '@/features/audience/api/audience-hooks'
import {
  MemberIdentity,
  useMemberName,
} from '@/features/audience/components/member-identity'
import { useDebouncedValue } from '@/features/audience/hooks/use-debounced-value'
import { SEARCH_MAX } from '@/features/audience/schemas/audience'
import type {
  BlockedMember,
  MemberIdentity as Identity,
} from '@/features/audience/types/audience'
import { cn } from '@/lib/utils'

/**
 * The blocked tab (presentation `AudienceView.tsx:1906-2123` @ `cfc9734`)
 * from `GET /subscription/block`. Kept: the count and "latest block" KPIs,
 * search (server `q`: name, alias, reason), the table and its empty states.
 * Not built: the email, the manual/automatic split and the "automatic"
 * badge (every block is manual, BE-SUBS-14), the unknown-link filter card
 * (a chat setting with no data here), and the policy card — what it promises
 * (no comments, no tips, no plans) is not what a block does (Q-23, Q-26);
 * the owner's copy is pending.
 */
export function BlockedTab({
  viewerId,
  onAdd,
  onUnblock,
  unblockingId,
}: {
  viewerId: number
  onAdd: () => void
  onUnblock: (member: Identity) => void
  /** The account being unblocked now, if any. */
  unblockingId: number | null
}) {
  const t = useTranslations('audience.blocked')
  const tAudience = useTranslations('audience')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const memberName = useMemberName()
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim())
  // The KPIs read the whole list (no search), the table the searched one.
  const allQuery = useBlockedListQuery(viewerId, '')
  const listQuery = useBlockedListQuery(viewerId, q)

  if (allQuery.isPending || listQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label={tCommon('loading')}>
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }
  if (!allQuery.data || !listQuery.data) {
    return (
      <ErrorState
        title={tAudience('loadError.title')}
        description={tAudience('loadError.body')}
        action={
          <Button
            type="button"
            disabled={allQuery.isFetching || listQuery.isFetching}
            onClick={() => {
              if (allQuery.isError) void allQuery.refetch()
              if (listQuery.isError) void listQuery.refetch()
            }}
          >
            {tCommon('retry')}
          </Button>
        }
      />
    )
  }

  const total = allQuery.data.pages[0]?.total ?? 0
  const latest = allQuery.data.pages[0]?.items[0] ?? null
  const rows = listQuery.data.pages.flatMap((page) => page.items)

  return (
    <div className="space-y-5">
      {/* The design's four-column grid; two of its cards have data. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="gap-0 rounded-md p-4">
          <p className="text-label text-muted-foreground">{t('count')}</p>
          <p className="numeric-price mt-1 text-title-sm font-bold text-red-600 dark:text-red-400">
            {tAudience('kpi.people', { count: total })}
          </p>
          <p className="mt-0.5 text-label text-muted-foreground">
            {t('countSub')}
          </p>
        </Card>
        <Card className="gap-0 rounded-md p-4">
          <p className="text-label text-muted-foreground">{t('last')}</p>
          <p className="numeric-price mt-1 text-title-sm font-bold text-foreground">
            {latest
              ? format.dateTime(new Date(latest.blockedAt), {
                  dateStyle: 'short',
                })
              : '—'}
          </p>
          <p className="mt-0.5 truncate text-label text-muted-foreground">
            {latest ? (
              <>
                <bdi>{memberName(latest.member)}</bdi>
                {latest.member.displayName && latest.member.alias ? (
                  <>
                    {' ('}
                    <bdi dir="ltr">@{latest.member.alias}</bdi>
                    {')'}
                  </>
                ) : null}
              </>
            ) : (
              t('lastNone')
            )}
          </p>
        </Card>
      </div>

      <Card className="gap-0 rounded-md border-red-500/20 bg-red-50/50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
            <ShieldAlert className="size-5" aria-hidden />
          </div>
          <div>
            <h3 className="text-body font-bold text-foreground">
              {t('rulesTitle')}
            </h3>
            <p className="mt-1 text-label leading-relaxed text-red-700 dark:text-red-300">
              {t('rulesBody')}
            </p>
          </div>
        </div>
      </Card>

      <Card className="gap-0 rounded-md p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-400" />
            <Input
              type="text"
              value={search}
              maxLength={SEARCH_MAX}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t('searchPlaceholder')}
              placeholder={t('searchPlaceholder')}
              className="ps-9.5 pe-9"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={t('clearSearch')}
                className="absolute inset-y-0 end-3 my-auto flex size-4 cursor-pointer items-center justify-center text-ink-400 hover:text-ink-600"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
          <Button
            type="button"
            variant="inverse"
            onClick={onAdd}
            className="shrink-0"
          >
            <Ban className="size-3.5" aria-hidden />
            {t('action')}
          </Button>
        </div>
      </Card>

      <Card
        className={cn(
          'gap-0 overflow-hidden rounded-md py-0 shadow-xs transition-opacity',
          listQuery.isPlaceholderData && 'opacity-60'
        )}
        aria-busy={listQuery.isPlaceholderData}
      >
        {rows.length === 0 ? (
          <div className="p-8 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-money-50 text-money-600 dark:bg-money-500/15 dark:text-money-400">
              <Check className="size-6" aria-hidden />
            </div>
            <h3 className="mt-3 text-body-lg font-bold text-foreground">
              {total === 0 ? t('emptyTitle') : t('noMatchTitle')}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-label text-muted-foreground">
              {total === 0 ? t('emptyBody') : t('noMatchBody')}
            </p>
            {search ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSearch('')}
                className="mt-3"
              >
                {t('clearSearch')}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-body-sm">
              <thead className="bg-muted/70 text-label font-semibold text-muted-foreground">
                <tr>
                  <th className="py-3 ps-4 pe-3 text-start">
                    {t('columns.user')}
                  </th>
                  <th className="px-3 py-3 text-start">
                    {t('columns.reason')}
                  </th>
                  <th className="px-3 py-3 text-start">{t('columns.date')}</th>
                  <th className="px-3 py-3 text-start">
                    {t('columns.status')}
                  </th>
                  <th className="py-3 ps-3 pe-4 text-end">
                    {t('columns.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => (
                  <BlockedRow
                    key={row.member.id}
                    row={row}
                    unblocking={unblockingId === row.member.id}
                    onUnblock={onUnblock}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {listQuery.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {listQuery.isFetchNextPageError ? (
            <p role="alert" className="text-label text-destructive">
              {tAudience('loadMoreFailed')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={listQuery.isFetchingNextPage}
            onClick={() => void listQuery.fetchNextPage()}
          >
            {listQuery.isFetchingNextPage
              ? tAudience('loadingMore')
              : tAudience('loadMore')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function BlockedRow({
  row,
  unblocking,
  onUnblock,
}: {
  row: BlockedMember
  unblocking: boolean
  onUnblock: (member: Identity) => void
}) {
  const t = useTranslations('audience.blocked')
  const format = useFormatter()
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'short' })

  return (
    <tr className="transition-colors hover:bg-muted/40">
      <td className="py-3 ps-4 pe-3">
        <MemberIdentity
          member={row.member}
          avatarClassName="rounded-md ring-1 ring-red-500/20"
        />
      </td>
      <td className="max-w-sm px-3 py-3 text-label text-ink-700 dark:text-ink-300">
        <span className="inline-flex items-center gap-1.5">
          <Ban className="size-3.5 shrink-0 text-red-500" aria-hidden />
          <span>{row.reason ?? '—'}</span>
        </span>
      </td>
      <td className="numeric px-3 py-3 text-label whitespace-nowrap text-muted-foreground">
        {date(row.blockedAt)}
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="red">{t('badge')}</Badge>
          {/* Q-23: a block leaves a running membership alone. */}
          {row.membership ? (
            <Badge variant="neutral">
              {t('accessUntil', { date: date(row.membership.endsAt) })}
            </Badge>
          ) : null}
        </div>
      </td>
      <td className="py-3 ps-3 pe-4 text-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={unblocking}
          onClick={() => onUnblock(row.member)}
          className="h-8 px-2.5 text-label text-money-700 dark:text-money-300"
        >
          <Unlock className="size-3.5" aria-hidden />
          {t('unblock')}
        </Button>
      </td>
    </tr>
  )
}

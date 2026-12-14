'use client'

import { FileText, Receipt, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { Money } from '@/components/common/money'
import { SearchIcon, WalletIcon } from '@/components/icons/app-icons'
import { AppDialog } from '@/components/ui/app-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebouncedValue } from '@/features/audience'
import { useEarningsListQuery } from '@/features/payouts/api/payouts-hooks'
import { ReportsError } from '@/features/payouts/components/report-states'
import { EARNINGS_QUERY_MAX } from '@/features/payouts/schemas/payouts'
import type { Earning } from '@/features/payouts/types/payouts'
import { Link } from '@/i18n/navigation'
import { httpUrlOrNull } from '@/lib/url'
import { cn } from '@/lib/utils'

/**
 * «همه تراکنش‌ها» and «عضویت و تمدید»: a membership is all the back-end sells
 * (FQ-13, FQ-31), so today both list the same payments.
 */
const CHIPS = ['all', 'membership'] as const
type Chip = (typeof CHIPS)[number]

/**
 * The sales toolbar and table (presentation `PayoutsView.tsx:1882-2059` @
 * `4de7f73`): `GET /payouts/earnings/payments` lists paid payments and does
 * the search (`q`: buyer name, username, tier title). Neither chip names one
 * back-end `kind`, so none is sent. Not built: CSV export (FQ-59), the gateway
 * name (fake gateway).
 */
export function SalesTab({
  viewerId,
  total,
}: {
  viewerId: number
  /** Every paid payment of the page (`allTime.count`), whatever the search. */
  total: number
}) {
  const t = useTranslations('payouts')
  const format = useFormatter()
  const [search, setSearch] = useState('')
  const [chip, setChip] = useState<Chip>('all')
  const [receipt, setReceipt] = useState<Earning | null>(null)
  // A username is stored without the `@` the table prints before it.
  const q = useDebouncedValue(search.trim().replace(/^@/, ''))
  const query = useEarningsListQuery(viewerId, q)
  const items = query.data?.pages.flatMap((page) => page.items)

  const clear = () => {
    setSearch('')
    setChip('all')
  }

  return (
    <div className="space-y-5">
      <Card className="gap-0 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-400" />
            <Input
              type="text"
              value={search}
              maxLength={EARNINGS_QUERY_MAX}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t('sales.searchPlaceholder')}
              placeholder={t('sales.searchPlaceholder')}
              className="ps-9.5 pe-9 text-body-sm font-medium md:text-body-sm"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={t('history.clearSearch')}
                className="absolute inset-y-0 end-3 my-auto flex size-5 cursor-pointer items-center justify-center text-ink-400 hover:text-ink-600 dark:hover:text-white"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="dark">
              <Link href="/payments">
                <WalletIcon className="size-4" />
                {t('sales.withdraw')}
              </Link>
            </Button>
          </div>
        </div>

        <div
          role="group"
          aria-label={t('sales.filterLabel')}
          className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3"
        >
          <span className="text-label font-medium text-muted-foreground">
            {t('sales.filterLabel')}
          </span>
          {CHIPS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={chip === value}
              onClick={() => setChip(value)}
              className={cn(
                'cursor-pointer rounded-md px-3 py-1.5 text-label font-semibold transition-colors',
                chip === value
                  ? 'bg-inverse text-inverse-foreground'
                  : 'bg-ink-100/70 text-muted-foreground hover:bg-ink-100 dark:bg-white/5 dark:hover:bg-white/10'
              )}
            >
              {value === 'all'
                ? t('sales.all', { count: total })
                : t('sales.membership')}
            </button>
          ))}
        </div>
      </Card>

      {!items && query.isError ? (
        <ReportsError
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <Card className="gap-0 overflow-hidden py-0 shadow-2xs">
          {!items ? (
            <SalesSkeleton />
          ) : items.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-body font-semibold text-foreground">
                {t('sales.noMatchTitle')}
              </p>
              <p className="mt-1 text-label text-muted-foreground">
                {t('sales.noMatchBody')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clear}
                className="mt-3"
              >
                {t('history.clearFilters')}
              </Button>
            </div>
          ) : (
            <div
              className={cn(
                'overflow-x-auto transition-opacity',
                query.isPlaceholderData && 'opacity-60'
              )}
              aria-busy={query.isPlaceholderData}
            >
              <table className="w-full text-start text-label">
                <thead>
                  <tr className="border-b bg-muted/50 text-label text-muted-foreground">
                    <th className="py-3.5 ps-4 pe-3 text-start font-semibold">
                      {t('sales.columns.buyer')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('sales.columns.kind')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('sales.columns.item')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('sales.columns.amount')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('sales.columns.date')}
                    </th>
                    <th className="px-3 py-3.5 text-start font-semibold">
                      {t('sales.columns.status')}
                    </th>
                    <th className="py-3.5 ps-3 pe-4 text-end font-semibold">
                      {t('sales.columns.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((sale) => (
                    <tr
                      key={sale.id}
                      className="transition-colors hover:bg-muted/50"
                    >
                      <td className="py-3.5 ps-4 pe-3">
                        <div className="flex items-center gap-2.5">
                          <BuyerAvatar buyer={sale.buyer} className="size-8" />
                          <div>
                            <p className="font-semibold text-foreground">
                              {sale.buyer.displayName}
                            </p>
                            {sale.buyer.alias ? (
                              <p
                                className="font-mono text-caption text-ink-400"
                                dir="ltr"
                              >
                                @{sale.buyer.alias}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge variant="violet">
                          {t(`kinds.${sale.kind}`)}
                        </Badge>
                      </td>
                      <td className="px-3 py-3.5 font-medium text-foreground">
                        {sale.tier?.title ?? '—'}
                      </td>
                      <td className="numeric-price px-3 py-3.5 font-semibold whitespace-nowrap text-foreground">
                        <Money amountToman={sale.grossToman} />
                      </td>
                      <td className="numeric px-3 py-3.5 whitespace-nowrap text-muted-foreground">
                        {format.dateTime(new Date(sale.verifiedAt), {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge variant="money">{t('sales.success')}</Badge>
                      </td>
                      <td className="py-3.5 ps-3 pe-4 text-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setReceipt(sale)}
                          className="h-8 px-2.5 text-label"
                        >
                          <FileText className="size-3.5" aria-hidden />
                          {t('sales.receipt')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {query.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {query.isFetchNextPageError ? (
            <p role="alert" className="text-label text-destructive">
              {t('sales.loadMoreFailed')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetchingNextPage || query.isPlaceholderData}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage
              ? t('sales.loadingMore')
              : t('sales.loadMore')}
          </Button>
        </div>
      ) : null}

      <ReceiptDialog sale={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

/** The buyer's avatar, or their initial without one. */
function BuyerAvatar({
  buyer,
  className,
}: {
  buyer: Earning['buyer']
  className: string
}) {
  const avatar = httpUrlOrNull(buyer.avatar)
  return (
    <Avatar
      aria-hidden
      className={cn(
        'shrink-0 ring-1 ring-ink-900/10 dark:ring-white/10',
        className
      )}
    >
      {avatar ? (
        <AvatarImage src={avatar} alt="" className="object-cover" />
      ) : null}
      <AvatarFallback className="text-label font-bold">
        {Array.from(buyer.displayName.trim())[0] ?? ''}
      </AvatarFallback>
    </Avatar>
  )
}

/** The rows' placeholder while the first answer is on its way. */
function SalesSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div
      className="space-y-3 p-4"
      role="status"
      aria-label={tCommon('loading')}
    >
      <Skeleton className="h-8" />
      <Skeleton className="h-8" />
      <Skeleton className="h-8" />
    </div>
  )
}

/**
 * The receipt (`PayoutsView.tsx:3288-3388`) from the payment's own stored
 * amounts. The fee row is the back-end's `feesToman`; the design's «(۶٪)» and
 * its client arithmetic are dropped (O-1). No gateway name.
 */
function ReceiptDialog({
  sale,
  onClose,
}: {
  sale: Earning | null
  onClose: () => void
}) {
  const t = useTranslations('payouts')
  const tCommon = useTranslations('common')
  const format = useFormatter()

  async function copyId(id: number) {
    try {
      await navigator.clipboard.writeText(String(id))
      toast.success(t('receipt.idCopied'))
    } catch {
      toast.error(t('receipt.copyFailed'))
    }
  }

  return (
    <AppDialog
      open={sale !== null}
      onClose={onClose}
      closeLabel={tCommon('close')}
      size="sm"
      title={t('receipt.title')}
      subtitle={sale ? t('receipt.subtitle', { id: sale.id }) : undefined}
      icon={<Receipt className="size-4 text-link" />}
      bodyClassName="space-y-4"
      footerClassName="justify-between"
      footer={
        sale ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyId(sale.id)}
            >
              {t('receipt.copyId')}
            </Button>
            <Button type="button" size="sm" onClick={onClose}>
              {tCommon('close')}
            </Button>
          </>
        ) : null
      }
    >
      {sale ? (
        <>
          <div className="flex items-center justify-between rounded-md border bg-muted/70 p-3.5">
            <div className="flex items-center gap-2.5">
              <BuyerAvatar buyer={sale.buyer} className="size-9" />
              <div>
                <p className="text-body-sm font-bold text-foreground">
                  {sale.buyer.displayName}
                </p>
                {sale.buyer.alias ? (
                  <p
                    className="font-mono text-caption text-muted-foreground"
                    dir="ltr"
                  >
                    @{sale.buyer.alias}
                  </p>
                ) : null}
              </div>
            </div>
            <Badge variant="money">{t('receipt.paid')}</Badge>
          </div>

          <dl className="divide-y rounded-md border text-label">
            <ReceiptRow label={t('receipt.item')}>
              <span className="font-semibold text-foreground">
                {sale.tier?.title ?? '—'}
              </span>
            </ReceiptRow>
            <ReceiptRow label={t('receipt.kind')}>
              <span className="font-medium text-ink-800 dark:text-ink-200">
                {t(`kinds.${sale.kind}`)}
              </span>
            </ReceiptRow>
            <ReceiptRow label={t('receipt.date')}>
              <span className="numeric text-ink-800 dark:text-ink-200">
                {format.dateTime(new Date(sale.verifiedAt), {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </span>
            </ReceiptRow>
            <ReceiptRow label={t('receipt.gross')}>
              <span className="numeric-price font-semibold text-foreground">
                <Money amountToman={sale.grossToman} />
              </span>
            </ReceiptRow>
            <ReceiptRow label={t('receipt.fees')}>
              <span className="numeric-price text-red-600 dark:text-red-400">
                <Money amountToman={sale.feesToman} negative />
              </span>
            </ReceiptRow>
            <div className="flex items-center justify-between gap-3 bg-money-50/40 px-3.5 py-3 dark:bg-money-500/6">
              <dt className="font-semibold text-ink-800 dark:text-ink-100">
                {t('receipt.net')}
              </dt>
              <dd className="numeric-price font-bold text-money-700 dark:text-money-300">
                <Money amountToman={sale.netToman} />
              </dd>
            </div>
          </dl>
        </>
      ) : null}
    </AppDialog>
  )
}

function ReceiptRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  )
}

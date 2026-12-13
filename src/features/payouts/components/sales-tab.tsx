'use client'

import { FileText, Receipt, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { Money } from '@/components/common/money'
import { SearchIcon } from '@/components/icons/app-icons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { filterEarnings } from '@/features/payouts/lib/filter-payouts'
import {
  EARNING_KINDS,
  type Earning,
  type EarningKind,
  type EarningsSummary,
} from '@/features/payouts/types/payouts'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

type KindFilter = 'all' | EarningKind

/**
 * The sales tab (presentation `PayoutsView.tsx:933-1162`), memberships only:
 * `GET /payouts/earnings/payments` lists paid payments, and a membership is
 * all the back-end sells (single-post purchase and tips are deferred,
 * FQ-13/FQ-31). KPI cards are this month's totals from the summary; search
 * and the type filter run over the pages loaded so far (the route has no
 * search). Not built: CSV export (FQ-44 (d)), the gateway name (no field).
 */
export function SalesTab({
  earnings,
  items,
  total,
  hasMore,
  loadingMore,
  loadMoreFailed,
  onLoadMore,
}: {
  earnings: EarningsSummary
  items: readonly Earning[]
  /** Every paid payment of the page (`page.total`), not only those loaded. */
  total: number
  hasMore: boolean
  loadingMore: boolean
  loadMoreFailed: boolean
  onLoadMore: () => void
}) {
  const t = useTranslations('payouts')
  const format = useFormatter()
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [receipt, setReceipt] = useState<Earning | null>(null)

  const filtered = filterEarnings(items, search, kind)
  const clear = () => {
    setSearch('')
    setKind('all')
  }
  const kindTone = {
    purchase: 'text-brand-600 dark:text-brand-400',
    renewal: 'text-money-600 dark:text-money-400',
    upgrade: 'text-foreground',
  } as const satisfies Record<EarningKind, string>

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <SalesKpi
          label={t('kpi.gross')}
          amountToman={earnings.month.grossToman}
          sub={t('sales.totalSub', { count: earnings.month.count })}
          tone="text-foreground"
        />
        {earnings.sources.map((source) => (
          <SalesKpi
            key={source.kind}
            label={t(`kinds.${source.kind}`)}
            amountToman={source.grossToman}
            sub={t('sales.kindSub', { count: source.count })}
            tone={kindTone[source.kind]}
          />
        ))}
      </div>

      <Card className="gap-0 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-400" />
            <Input
              type="text"
              value={search}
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
              <Link href="/payments?tab=payout_history">
                <FileText aria-hidden />
                {t('tabs.history')}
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
          {(['all', ...EARNING_KINDS] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              className={cn(
                'cursor-pointer rounded-md px-3 py-1.5 text-label font-semibold transition-colors',
                kind === value
                  ? 'bg-inverse text-inverse-foreground'
                  : 'bg-ink-100/70 text-muted-foreground hover:bg-ink-100 dark:bg-white/5 dark:hover:bg-white/10'
              )}
            >
              {value === 'all'
                ? t('sales.all', { count: total })
                : t(`kinds.${value}`)}
            </button>
          ))}
        </div>
      </Card>

      <Card className="gap-0 overflow-hidden py-0 shadow-2xs">
        {filtered.length === 0 ? (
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
          <div className="overflow-x-auto">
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
                {filtered.map((sale) => (
                  <tr
                    key={sale.id}
                    className="transition-colors hover:bg-muted/50"
                  >
                    <td className="py-3.5 ps-4 pe-3">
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
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge variant="violet">{t(`kinds.${sale.kind}`)}</Badge>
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
                        variant="outline"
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

      {hasMore ? (
        <div className="flex flex-col items-center gap-2">
          {loadMoreFailed ? (
            <p role="alert" className="text-label text-destructive">
              {t('sales.loadMoreFailed')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={loadingMore}
            onClick={onLoadMore}
          >
            {loadingMore ? t('sales.loadingMore') : t('sales.loadMore')}
          </Button>
        </div>
      ) : null}

      <ReceiptDialog sale={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

function SalesKpi({
  label,
  amountToman,
  sub,
  tone,
}: {
  label: string
  amountToman: number
  sub: string
  tone: string
}) {
  return (
    <Card className="gap-0 p-4">
      <p className="text-label text-muted-foreground">{label}</p>
      <p className={cn('numeric-price mt-1.5 text-title-sm font-bold', tone)}>
        <Money amountToman={amountToman} />
      </p>
      <p className="mt-0.5 text-caption text-muted-foreground">{sub}</p>
    </Card>
  )
}

/**
 * The receipt (`PayoutsView.tsx:1266-1356`) from the payment's own four
 * amounts. The design's one fee row (a fixed 6 % computed on the client) is
 * two rows of the back-end's fees; no avatar (no field) and no gateway name.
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
    <Dialog open={sale !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={tCommon('close')}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        {sale ? (
          <>
            <div className="flex items-center gap-2.5 px-5 py-4 pe-12">
              <div
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted text-link"
              >
                <Receipt className="size-4" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="truncate text-body-lg font-bold">
                  {t('receipt.title')}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-label leading-5">
                  {t('receipt.subtitle', { id: sale.id })}
                </DialogDescription>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">
              <div className="flex items-center justify-between rounded-md border bg-muted/70 p-3.5">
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
                <ReceiptRow label={t('receipt.platformFee')}>
                  <span className="numeric-price text-red-600 dark:text-red-400">
                    {'− '}
                    <Money amountToman={sale.platformFeeToman} />
                  </span>
                </ReceiptRow>
                <ReceiptRow label={t('receipt.gatewayFee')}>
                  <span className="numeric-price text-red-600 dark:text-red-400">
                    {'− '}
                    <Money amountToman={sale.gatewayFeeToman} />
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
            </div>

            <DialogFooter className="flex-row items-center justify-between gap-2 border-t px-5 py-3.5 sm:justify-between">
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
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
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

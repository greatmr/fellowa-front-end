'use client'

import { Check, Copy, ReceiptText, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { Money } from '@/components/common/money'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import type {
  PaymentKind,
  PaymentStatus,
} from '@/features/memberships/types/memberships'

/** A history row as the table shows it; page name and date are resolved. */
export type PaymentRow = {
  id: number
  date: string
  /** The page's public name; `null` when it cannot be told. */
  pageName: string | null
  kind: PaymentKind
  status: PaymentStatus
  amountToman: number
  trackingCode: string | null
}

/**
 * The payments table (presentation `SupporterPaymentsView.tsx:559-699` @
 * `4de7f73`). Every row is a membership payment, so the type is its `kind`,
 * worded as the reports page words it. Not ported: the row checkboxes and
 * select-all, which only feed the CSV export (dropped, FQ-44 (d)).
 */
export function PaymentsTable({
  rows,
  header,
  empty,
}: {
  rows: readonly PaymentRow[]
  /** The overview's compact title row (`:287-302`). */
  header?: ReactNode
  empty: ReactNode
}) {
  const t = useTranslations('memberships.history')
  const tKinds = useTranslations('payouts.kinds')

  async function copy(reference: string) {
    try {
      await navigator.clipboard.writeText(reference)
      toast.success(t('copied', { reference }))
    } catch {
      toast.error(t('copyFailed'))
    }
  }

  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-2xs">
      {header}
      {rows.length === 0 ? (
        empty
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-label">
            <thead>
              <tr className="border-b bg-muted/50 text-label text-muted-foreground">
                {(
                  [
                    'date',
                    'page',
                    'type',
                    'amount',
                    'reference',
                    'status',
                  ] as const
                ).map((column) => (
                  <th
                    key={column}
                    className="px-4 py-3.5 text-start font-semibold"
                  >
                    {t(`columns.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-muted/50"
                >
                  <td className="numeric px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                    {row.date}
                  </td>
                  <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-foreground">
                    <bdi>{row.pageName ?? t('unknownPage')}</bdi>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-ink-700 dark:text-ink-200">
                    {tKinds(row.kind)}
                  </td>
                  <td className="numeric-price px-4 py-3.5 font-semibold whitespace-nowrap text-foreground">
                    <Money amountToman={row.amountToman} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <bdi
                        dir="ltr"
                        className="font-mono text-caption text-muted-foreground tabular-nums"
                      >
                        {row.trackingCode ?? '—'}
                      </bdi>
                      {row.trackingCode ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (row.trackingCode) void copy(row.trackingCode)
                          }}
                          title={t('copyReference')}
                          aria-label={t('copyReference')}
                          className="flex size-6 cursor-pointer items-center justify-center rounded-sm text-ink-400 transition-colors hover:bg-ink-900/5 hover:text-ink-800 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <Copy className="size-3" aria-hidden />
                        </button>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={row.status === 'paid' ? 'money' : 'red'}>
                      {row.status === 'paid' ? (
                        <Check
                          className="size-3"
                          strokeWidth={2.4}
                          aria-hidden
                        />
                      ) : (
                        <X className="size-3" strokeWidth={2.4} aria-hidden />
                      )}
                      {t(row.status)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

/** The table's empty panel (`:304-342`). */
export function PaymentsEmpty({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 py-12 text-center">
      <div
        className="flex size-11 items-center justify-center rounded-md border bg-muted/70 text-ink-400"
        aria-hidden
      >
        <ReceiptText className="size-5" strokeWidth={1.6} />
      </div>
      <p className="text-body font-semibold text-foreground">{title}</p>
      <p className="max-w-xs text-label leading-5 text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

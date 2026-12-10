'use client'

import { CreditCard } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import type { Payout, PayoutStatus } from '@/features/payouts/types/payouts'

/**
 * Badge tones from the prototype (`PayoutsView.tsx:227-235`). `on_hold` has
 * no design label: «معلق», neutral (owner, FQ-44 (c)).
 */
const STATUS_TONE = {
  paid: 'money',
  approved: 'brand',
  requested: 'amber',
  rejected: 'red',
  on_hold: 'neutral',
} as const satisfies Record<PayoutStatus, string>

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const t = useTranslations('payouts.status')
  return <Badge variant={STATUS_TONE[status]}>{t(status)}</Badge>
}

/**
 * The payout table (presentation `renderHistoryTable`, `PayoutsView.tsx:429`).
 * `header` is the overview's compact title row; `empty` is what shows when
 * `rows` is empty — the caller knows whether that is "none yet" or "no match".
 * The prototype's row checkboxes (bulk CSV export) are out: no CSV export
 * in Phase 1 (owner, FQ-44 (d)).
 */
export function PayoutHistoryTable({
  rows,
  header,
  empty,
}: {
  rows: readonly Payout[]
  header?: ReactNode
  empty: ReactNode
}) {
  const t = useTranslations('payouts.history.columns')
  const format = useFormatter()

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
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t('id')}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t('amount')}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t('sheba')}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t('date')}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t('status')}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t('reference')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((payout) => (
                <tr
                  key={payout.id}
                  className="transition-colors hover:bg-muted/50"
                >
                  <td className="px-4 py-3.5 font-mono font-medium text-foreground">
                    <bdi dir="ltr">#{payout.id}</bdi>
                  </td>
                  <td className="numeric-price px-4 py-3.5 font-semibold whitespace-nowrap text-foreground">
                    <Money amountToman={payout.amountToman} />
                  </td>
                  <td className="px-4 py-3.5 font-mono text-muted-foreground">
                    <bdi dir="ltr">...{payout.shebaLast4}</bdi>
                  </td>
                  <td className="numeric px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                    {format.dateTime(new Date(payout.requestedAt), {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="px-4 py-3.5">
                    <PayoutStatusBadge status={payout.status} />
                  </td>
                  <td className="px-4 py-3.5 font-mono text-muted-foreground">
                    {payout.bankReference ? (
                      <bdi dir="ltr">{payout.bankReference}</bdi>
                    ) : (
                      '—'
                    )}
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

/** The table's empty panel (`PayoutsView.tsx:448-476`). */
export function PayoutHistoryEmpty({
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
        <CreditCard className="size-5" strokeWidth={1.6} />
      </div>
      <p className="text-body font-semibold text-foreground">{title}</p>
      <p className="max-w-xs text-label leading-5 text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

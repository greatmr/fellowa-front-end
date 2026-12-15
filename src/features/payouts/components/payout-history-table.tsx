'use client'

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
 * The payout table (presentation `renderPayoutHistoryTable`,
 * `SupporterPaymentsView.tsx:443-557` @ `4de7f73`).
 * `header` is the overview's compact title row; `emptyLine` is the one line
 * inside the frame when `rows` is empty (the head stays) — the caller knows
 * whether that is "none yet" or "no match" (FE-PAYOUT-04, D5).
 * The prototype's row checkboxes (bulk CSV export) are out: no CSV export
 * in Phase 1 (owner, FQ-44 (d)).
 */
export function PayoutHistoryTable({
  rows,
  header,
  emptyLine,
}: {
  rows: readonly Payout[]
  header?: ReactNode
  emptyLine: string
}) {
  const t = useTranslations('payouts.history.columns')
  const format = useFormatter()

  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-2xs">
      {header}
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
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-3.5 text-center text-muted-foreground"
                >
                  {emptyLine}
                </td>
              </tr>
            ) : null}
            {rows.map((payout) => (
              <tr
                key={payout.id}
                className="transition-colors hover:bg-muted/50"
              >
                <td className="px-4 py-3.5 font-mono font-medium text-foreground">
                  <bdi dir="ltr">#{payout.id}</bdi>
                </td>
                <td className="px-4 py-3.5 font-semibold text-foreground">
                  <Money amountToman={payout.amountToman} />
                </td>
                <td className="px-4 py-3.5 font-mono text-muted-foreground">
                  <bdi dir="ltr">...{payout.shebaLast4}</bdi>
                </td>
                <td className="numeric px-4 py-3.5 text-muted-foreground">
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
    </Card>
  )
}

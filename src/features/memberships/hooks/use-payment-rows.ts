'use client'

import { useFormatter } from 'next-intl'

import { usePaymentHistoryQuery } from '@/features/memberships/api/memberships-hooks'
import type { PaymentRow } from '@/features/memberships/components/payments-table'
import { DATE_FORMAT } from '@/features/memberships/lib/date-format'
import { publicPageTitle } from '@/lib/page-name'

/**
 * The caller's own payments as the table shows them: the design lists paid and
 * failed ones together, and the route answers one status per call, so both are
 * read and put back in the route's own order (newest `createdAt` first). Both
 * queries come back with the rows so a screen can render its loading and error
 * states.
 */
export function usePaymentRows(viewerId: number) {
  const paidQuery = usePaymentHistoryQuery(viewerId)
  const failedQuery = usePaymentHistoryQuery(viewerId, { status: 'failed' })
  const format = useFormatter()

  const rows: PaymentRow[] = [
    ...(paidQuery.data ?? []),
    ...(failedQuery.data ?? []),
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((payment) => ({
      id: payment.id,
      date: format.dateTime(
        new Date(payment.paidAt ?? payment.createdAt),
        DATE_FORMAT
      ),
      pageName: payment.page
        ? (publicPageTitle(payment.page)?.name ?? null)
        : null,
      kind: payment.kind,
      status: payment.status,
      amountToman: payment.amountToman,
      trackingCode: payment.trackingCode,
    }))

  return { rows, paidQuery, failedQuery }
}

'use client'

import { useFormatter } from 'next-intl'

import {
  useMembershipsQuery,
  usePaymentHistoryQuery,
} from '@/features/memberships/api/memberships-hooks'
import type { PaymentRow } from '@/features/memberships/components/payments-table'
import { DATE_FORMAT } from '@/features/memberships/lib/date-format'
import { pagesByTier } from '@/features/memberships/lib/filter-memberships'
import { publicPageTitle } from '@/lib/page-name'

/**
 * The caller's own payments as the table shows them. `GET /payouts/history`
 * names no page, so the page comes from the caller's memberships (see
 * `pagesByTier`). Both queries come back with the rows so a screen can render
 * its loading and error states.
 */
export function usePaymentRows(viewerId: number) {
  const membershipsQuery = useMembershipsQuery(viewerId)
  const historyQuery = usePaymentHistoryQuery(viewerId)
  const format = useFormatter()

  const pages = pagesByTier(membershipsQuery.data?.items ?? [])
  const rows: PaymentRow[] = (historyQuery.data ?? []).map((payment) => {
    const page = payment.tierId === null ? undefined : pages.get(payment.tierId)
    return {
      id: payment.id,
      date: format.dateTime(
        new Date(payment.paidAt ?? payment.createdAt),
        DATE_FORMAT
      ),
      pageName: page ? (publicPageTitle(page)?.name ?? null) : null,
      amountToman: payment.amountToman,
      trackingCode: payment.trackingCode,
    }
  })

  return { rows, membershipsQuery, historyQuery }
}

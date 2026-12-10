import type {
  Earning,
  EarningKind,
  Payout,
  PayoutStatus,
} from '@/features/payouts/types/payouts'
import { toLatinDigits } from '@/lib/digits'

export type PayoutStatusFilter = 'all' | PayoutStatus

/**
 * The history tab's search and status filter (presentation
 * `PayoutsView.tsx:193-205`): the query matches the id, the IBAN's last four
 * digits or the bank reference. Persian digits typed in the box match too.
 * Reads the rows; never reorders them (the back-end sends newest first).
 */
export function filterPayouts(
  payouts: readonly Payout[],
  query: string,
  status: PayoutStatusFilter
): Payout[] {
  const q = toLatinDigits(query).trim().toLowerCase().replace(/^#/, '')
  return payouts.filter((payout) => {
    if (status !== 'all' && payout.status !== status) return false
    if (!q) return true
    return (
      String(payout.id).includes(q) ||
      payout.shebaLast4.toLowerCase().includes(q) ||
      (payout.bankReference?.toLowerCase().includes(q) ?? false)
    )
  })
}

/**
 * The sales tab's search and type filter (presentation `PayoutsView.tsx:259`)
 * over the payments loaded so far: buyer name, username, tier title or id.
 */
export function filterEarnings(
  items: readonly Earning[],
  query: string,
  kind: 'all' | EarningKind
): Earning[] {
  const q = toLatinDigits(query).trim().toLowerCase().replace(/^[#@]/, '')
  return items.filter((item) => {
    if (kind !== 'all' && item.kind !== kind) return false
    if (!q) return true
    return (
      item.buyer.displayName.toLowerCase().includes(q) ||
      (item.buyer.alias?.toLowerCase().includes(q) ?? false) ||
      (item.tier?.title.toLowerCase().includes(q) ?? false) ||
      String(item.id).includes(q)
    )
  })
}

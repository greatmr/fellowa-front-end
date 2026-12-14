import type { SupporterMembership } from '@/features/memberships/types/memberships'
import { toLatinDigits } from '@/lib/digits'

const normalize = (query: string) =>
  toLatinDigits(query).trim().toLowerCase().replace(/^@/, '')

/**
 * The memberships tab's search (presentation `SupporterPaymentsView.tsx:80-89`):
 * the page's name or username, or the tier title. Reads the rows; never
 * reorders them.
 */
export function filterMemberships(
  items: readonly SupporterMembership[],
  query: string
): SupporterMembership[] {
  const q = normalize(query)
  if (!q) return [...items]
  return items.filter(
    (item) =>
      (item.page.pageName?.toLowerCase().includes(q) ?? false) ||
      (item.page.alias?.toLowerCase().includes(q) ?? false) ||
      item.tier.title.toLowerCase().includes(q)
  )
}

/**
 * The history tab's search (presentation `:91-106`) over what each row shows:
 * the page's name, the tracking code and the date as displayed.
 */
export function matchesPaymentSearch(
  query: string,
  fields: readonly (string | null)[]
): boolean {
  const q = normalize(query)
  if (!q) return true
  return fields.some(
    (field) => field !== null && toLatinDigits(field).toLowerCase().includes(q)
  )
}

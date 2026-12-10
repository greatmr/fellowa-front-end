import type {
  MembershipPage,
  SupporterMembership,
} from '@/features/memberships/types/memberships'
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
 * `PaymentView` names no page, only the tier it bought. A tier belongs to one
 * page, so the caller's own memberships tell which page a payment went to;
 * a tier none of them is on stays unknown (the design's «ناشناس»). Known
 * limit: a membership's `tier.id` is its tier now, while a payment names the
 * tier it bought, so a payment made before an upgrade or a scheduled downgrade
 * moved the row reads unknown. The fix is a page on `PaymentView` (back-end
 * follow-up), which retires this map.
 */
export function pagesByTier(
  items: readonly SupporterMembership[]
): ReadonlyMap<number, MembershipPage> {
  return new Map(items.map((item) => [item.tier.id, item.page]))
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

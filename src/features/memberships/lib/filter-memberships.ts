import { toLatinDigits } from '@/lib/digits'

const normalize = (query: string) =>
  toLatinDigits(query).trim().toLowerCase().replace(/^@/, '')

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

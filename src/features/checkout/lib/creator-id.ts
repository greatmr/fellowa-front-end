/** `?creator=` as a single string, or `null` when absent or repeated. */
export function creatorIdOf(
  value: string | string[] | undefined
): string | null {
  return typeof value === 'string' ? value : null
}

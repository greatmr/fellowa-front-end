/**
 * A tab or scope change is written to the URL without a server round-trip:
 * `useSearchParams` follows `history.replaceState`. The state must be `null`:
 * handed back its own `history.state`, Next.js treats the call as internal and
 * the params never update.
 */
export function replaceSearchParam(name: string, value: string) {
  const url = new URL(window.location.href)
  url.searchParams.set(name, value)
  window.history.replaceState(null, '', url)
}

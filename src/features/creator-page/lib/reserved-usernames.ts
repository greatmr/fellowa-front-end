/**
 * The usernames nobody may claim: the 21 of FQ-21 (2026-11-17; the backend's
 * `RESERVED_ALIASES` line in `back-end/README.md`) and `payments`, the app's
 * own route since FE-PAYOUT-02. `/<name>` for one of them
 * is never a page (FQ-37): a static route of the app wins first, and
 * otherwise it is a 404 without a lookup.
 */
const RESERVED_USERNAMES = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'login',
  'signup',
  'studio',
  'explore',
  'settings',
  'help',
  'support',
  'about',
  'terms',
  'privacy',
  'blog',
  'fellowa',
  'www',
  'mail',
  'pay',
  'payment',
  'checkout',
  'payments',
])

/** Whether `name` is reserved, in any letter case. */
export function isReservedUsername(name: string): boolean {
  return RESERVED_USERNAMES.has(name.toLowerCase())
}

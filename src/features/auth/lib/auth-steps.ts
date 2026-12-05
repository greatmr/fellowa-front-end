import {
  addressStepStandsAlone,
  authHref,
  safeReturnTo,
} from '@/features/auth/lib/return-to'

/**
 * The auth frame's per-step chrome (presentation `AuthContainer` @ fdb5f6c):
 * where the round back button in the header goes from each route. The first
 * step of a flow, and routes that are not steps, have none. `/auth/account`
 * has none either: the account is signed in by then, and `/auth` would send
 * it on to its destination, out of sign-up. `/auth/interests` goes back to
 * the address step in its return mode (`BACK_FROM_INTERESTS`), which keeps the
 * page it has just created, so the address can still be changed (FE-AUTH-08).
 */
const BACK: Readonly<Record<string, string>> = {
  '/auth/otp': '/auth',
  '/auth/password': '/auth',
  '/auth/url': '/auth/account',
  '/auth/interests': '/auth/url',
  '/auth/login/email': '/auth',
  '/auth/register/email': '/auth',
  '/auth/forgot-password': '/auth/login/email',
  '/auth/reset-password': '/auth/forgot-password',
}

/**
 * The query that opens the address step as a return from the interests step
 * (FE-AUTH-08): the account's page exists, and its address may still change.
 * Harmless if typed by hand: it only ever shows the account its own page.
 */
export const BACK_FROM_INTERESTS: Readonly<Record<string, string>> = {
  from: 'interests',
}

/** Whether the address step's `from` query is {@link BACK_FROM_INTERESTS}. */
export function returnsFromInterests(from: unknown): boolean {
  return from === BACK_FROM_INTERESTS.from
}

/**
 * The back target for `pathname` (locale-free), keeping the destination. The
 * address step opened from a page rather than sign-up (settings, the dashboard
 * checklist; FE-ONB-02) goes back to that page, not to the account step. In
 * its return mode (`from`) it goes back to the interests: the account step
 * would end sign-up there, skipping the interests.
 */
export function authBackHref(
  pathname: string,
  returnTo?: string,
  from?: string | null
) {
  if (pathname === PAGE_ADDRESS_PATH) {
    if (addressStepStandsAlone(returnTo)) return safeReturnTo(returnTo)
    if (returnsFromInterests(from)) return INTERESTS_PATH
  }
  const target = BACK[pathname]
  if (!target) return null
  return pathname === INTERESTS_PATH
    ? authHref(target, returnTo, { ...BACK_FROM_INTERESTS })
    : authHref(target, returnTo)
}

/**
 * The registration steps after the code: the account, the page address and
 * the interests (FE-AUTH-08; presentation `AuthContainer` @ af4966f). The
 * page-category step of FQ-23 is retired (FQ-36, FE-AUTH-10, 2026-12-05).
 */
export const SIGN_UP_STEPS = 3

/** The route whose visual column shows the live page preview. */
export const PAGE_ADDRESS_PATH = '/auth/url'

/**
 * Step 3 of 3 of sign-up, its last: the categories the account likes. Its
 * visual column previews how they re-order the sample creators.
 */
export const INTERESTS_PATH = '/auth/interests'

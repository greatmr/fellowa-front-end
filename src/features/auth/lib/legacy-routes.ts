/**
 * Retired routes kept as redirects, because links elsewhere still use them
 * (`/auth/login?returnTo=/creators/7`). Next.js passes the query through, so
 * `returnTo` and `reason` survive. Imported by `next.config.ts`: no `@/` alias.
 *
 * - FE-AUTH-04: sign-in and sign-up are one phone-first flow at `/auth`. The
 *   email screens below the old entries (`/auth/login/email`, …) are not
 *   matched.
 * - FE-ONB-02 (FQ-20): the old onboarding (name → username → socials) is
 *   retired; choosing the page's username is the address step, `/auth/url`.
 *   Its old `step` query is passed along and ignored.
 * - FE-AUTH-10 (FQ-36): sign-up is three steps again; the page-category step
 *   is retired. A link to it (an open tab mid-sign-up) opens the interests
 *   step, which now ends sign-up and keeps the account's own checks, with
 *   `returnTo` kept.
 *
 * The locale-prefixed forms stay: `/en/auth/login` → `/en/auth`, which the
 * proxy then redirects to `/auth` while storing English in the locale cookie
 * (FE-I18N-01: URLs carry no locale).
 */
const LEGACY_ROUTES = [
  ['/auth/login', '/auth'],
  ['/auth/register', '/auth'],
  ['/onboarding', '/auth/url'],
  ['/auth/category', '/auth/interests'],
] as const

export function legacyAuthRedirects() {
  return LEGACY_ROUTES.flatMap(([path, destination]) => [
    { source: path, destination, permanent: false },
    {
      source: `/:locale(fa|en)${path}`,
      destination: `/:locale${destination}`,
      permanent: false,
    },
  ])
}

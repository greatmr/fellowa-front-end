/**
 * The username link (FQ-37, 2026-12-05): every page's shareable address is
 * `<NEXT_PUBLIC_APP_URL>/<alias>`, with the existing username rules (FQ-21).
 * It supersedes FQ-18's "`@username` as wording only". Built from the
 * configured origin, never a hardcoded host.
 */

/** The configured app origin without a trailing slash; `null` when unset. */
function appOrigin(appUrl: string | undefined): string | null {
  const origin = appUrl?.trim().replace(/\/+$/, '')
  return origin ? origin : null
}

/** The origin's host (`fellowa.ir`, `localhost:3000`); `null` when unset or invalid. */
function appHost(appUrl: string | undefined): string | null {
  const origin = appOrigin(appUrl)
  if (!origin) return null
  try {
    return new URL(origin).host || null
  } catch {
    return null
  }
}

/**
 * What the address step's field and its preview show before the username:
 * `fellowa.ir/` from the configured origin, or `/` when none is configured.
 */
export function usernameLinkPrefix(appUrl: string | undefined): string {
  return `${appHost(appUrl) ?? ''}/`
}

/**
 * A page's username link: `display` is host-and-path for reading
 * (`fellowa.ir/sara`), `url` is absolute for copying. `url` is `null` when
 * the origin is not configured, so nothing relative is ever copied as if it
 * were shareable.
 */
export function usernameLink(
  appUrl: string | undefined,
  alias: string
): { display: string; url: string | null } {
  const origin = appOrigin(appUrl)
  return {
    display: `${usernameLinkPrefix(appUrl)}${alias}`,
    url: origin ? `${origin}/${alias}` : null,
  }
}

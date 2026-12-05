/**
 * The creator's page by id (C-9: `/creators/:id`), the base of its post
 * reader addresses. The link to share is the username link instead
 * (`usernameLink`, FQ-37). `url` is absolute, from `NEXT_PUBLIC_APP_URL`;
 * `null` when that is not configured, so nothing relative is ever copied as
 * if it were shareable.
 */
export function publicPageAddress(
  appUrl: string | undefined,
  viewerId: number
): { path: string; url: string | null } {
  const path = `/creators/${viewerId}`
  const origin = appUrl?.trim().replace(/\/+$/, '')
  return { path, url: origin ? `${origin}${path}` : null }
}

/**
 * A post's reader address on the public page (`/creators/:id/posts/:postId`),
 * absolute from the page's own `url`; `null` when that is `null`.
 */
export function postReaderUrl(
  pageUrl: string | null,
  postId: number
): string | null {
  return pageUrl === null ? null : `${pageUrl}/posts/${postId}`
}

/**
 * The owner's own page (FQ-37, FE-PAGE-04; formerly `/creator`): it previews
 * an unpublished page and shows a published one (BE-LAND-10).
 */
export const OWN_PAGE_PATH = '/me'

/**
 * Where "View my page" goes (owner decision 2026-11-22): {@link OWN_PAGE_PATH}.
 * No item at all without an address (no alias, so no page yet).
 */
export function ownPageHref(user: {
  alias: string | null
}): string | undefined {
  return user.alias === null ? undefined : OWN_PAGE_PATH
}

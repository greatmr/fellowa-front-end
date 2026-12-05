import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { resolveUsername } from '@/features/creator-page/server/resolve-username'
import { OWN_PAGE_PATH } from '@/features/dashboard'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/**
 * The username link `fellowa.ir/<username>` (FE-PAGE-04, FQ-37). Static
 * routes match first; this one only resolves: the owner to `/me`, anyone
 * else to the page's `/creators/:id` (C-9 keeps page reads on the id), and
 * an unknown, unpublished, reserved or malformed username to the 404.
 */
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; username: string }>
}) {
  const { locale, username } = await params
  setRequestLocale(locale)
  // A username is ASCII letters, digits and `_`: an encoded segment can
  // never be one, so it is checked as it arrives.
  const target = await resolveUsername(username)
  if (target.kind === 'notFound') notFound()
  return redirect({
    href: target.kind === 'own' ? OWN_PAGE_PATH : `/creators/${target.id}`,
    locale: locale as Locale,
  })
}

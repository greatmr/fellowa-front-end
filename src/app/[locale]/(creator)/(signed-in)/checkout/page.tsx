import { setRequestLocale } from 'next-intl/server'

import { getSession } from '@/features/auth/server/session'
import { CheckoutPage } from '@/features/checkout'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/**
 * Plan checkout (FE-PAY-01): `/checkout?creator=<page id>&tier=<tier id>`.
 * The signed-in gate is the group's layout; the page also needs the viewer's
 * id for the one mutation, so it reads the session itself.
 */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{
    creator?: string | string[]
    tier?: string | string[]
  }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const [session, { creator, tier }] = await Promise.all([
    getSession(),
    searchParams,
  ])
  if (!session) return redirect({ href: '/auth', locale: locale as Locale })
  return (
    <CheckoutPage viewerId={session.user.id} creator={creator} tier={tier} />
  )
}

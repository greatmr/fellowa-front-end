import { hasLocale } from 'next-intl'
import { notFound } from 'next/navigation'

import { SessionGate } from '@/features/auth/components/session-gate'
import { routing } from '@/i18n/routing'

/**
 * The panel routes' session gate: signed out → sign in, unverified → verify
 * the email. `/me` is outside this group because it gates itself and keeps
 * `returnTo=/me` (FE-PAGE-06); the frame around both is `../layout.tsx`.
 */
export default async function SignedInLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()

  return <SessionGate locale={locale}>{children}</SessionGate>
}

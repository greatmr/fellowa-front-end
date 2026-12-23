import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { PageContainer } from '@/components/layout/page-container'
import { getSession } from '@/features/auth/server/session'
import { TierEditor } from '@/features/tiers/components/tier-editor'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/** `/tiers/:tierId`: one plan's builder, loaded from `GET /tire/:id`. */
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; tierId: string }>
}) {
  const { locale, tierId: rawTierId } = await params
  setRequestLocale(locale)
  if (!/^[1-9]\d{0,14}$/.test(rawTierId)) notFound()
  const tierId = Number(rawTierId)
  if (!Number.isSafeInteger(tierId)) notFound()
  const session = await getSession()
  if (!session) return redirect({ href: '/auth', locale: locale as Locale })
  if (!session.user.isVerified) {
    return redirect({ href: '/auth/verify-email', locale: locale as Locale })
  }
  return (
    <PageContainer width="wide">
      <TierEditor viewerId={session.user.id} tierId={tierId} />
    </PageContainer>
  )
}

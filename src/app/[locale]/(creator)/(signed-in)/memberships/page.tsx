import { setRequestLocale } from 'next-intl/server'

import { PageContainer } from '@/components/layout/page-container'
import { getSession } from '@/features/auth/server/session'
import { SupporterPaymentsView } from '@/features/memberships'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/** My memberships and payments, the supporter side (FE-SUP-01). */
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const session = await getSession()
  if (!session) return redirect({ href: '/auth', locale: locale as Locale })
  if (!session.user.isVerified) {
    return redirect({ href: '/auth/verify-email', locale: locale as Locale })
  }
  return (
    <PageContainer width="wide">
      <SupporterPaymentsView viewerId={session.user.id} />
    </PageContainer>
  )
}

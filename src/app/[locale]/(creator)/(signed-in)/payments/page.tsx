import { setRequestLocale } from 'next-intl/server'
import { Suspense } from 'react'

import { PageContainer } from '@/components/layout/page-container'
import { getSession } from '@/features/auth/server/session'
import {
  PaymentsSkeleton,
  PaymentsView,
} from '@/features/payouts/components/payments-view'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/** Wallet, payouts, bank account and the account's own payments (FE-PAYOUT-02). */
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
      {/* `?tab=` is read on the client (`useSearchParams`). */}
      <Suspense fallback={<PaymentsSkeleton />}>
        <PaymentsView viewerId={session.user.id} />
      </Suspense>
    </PageContainer>
  )
}

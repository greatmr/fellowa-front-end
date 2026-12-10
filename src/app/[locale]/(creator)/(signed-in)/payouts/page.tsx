import { setRequestLocale } from 'next-intl/server'

import { PageContainer } from '@/components/layout/page-container'
import { getSession } from '@/features/auth/server/session'
import { PayoutsView } from '@/features/payouts/components/payouts-view'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { env } from '@/lib/env'
import { usernameLink } from '@/lib/username-link'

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
      <PayoutsView
        viewerId={session.user.id}
        pageUrl={
          session.user.alias
            ? usernameLink(env.NEXT_PUBLIC_APP_URL, session.user.alias).url
            : null
        }
      />
    </PageContainer>
  )
}

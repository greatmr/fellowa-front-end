import { setRequestLocale } from 'next-intl/server'
import { Suspense } from 'react'

import { PageContainer } from '@/components/layout/page-container'
import { getSession } from '@/features/auth/server/session'
import { getDashboardProfile } from '@/features/dashboard/api/dashboard-api'
import { publishBlockedBy } from '@/features/dashboard/lib/setup-steps'
import {
  ReportsSkeleton,
  ReportsView,
} from '@/features/payouts/components/reports-view'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/** Reports: subscriptions and earnings (FE-RPT-01). */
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
  // Only for the unpublished card: the reports render without it.
  const facts = await getDashboardProfile(session.token, session.user.id).then(
    (profile) => ({ ...profile.facts, hasPost: null }),
    () => null
  )
  const published = facts?.isPublished === true

  return (
    <PageContainer width="wide">
      {/* `?tab=` and `?scope=` are read on the client (`useSearchParams`). */}
      <Suspense fallback={<ReportsSkeleton />}>
        <ReportsView
          viewerId={session.user.id}
          page={{
            publish: facts
              ? { published, blocked: publishBlockedBy(facts) !== null }
              : null,
          }}
        />
      </Suspense>
    </PageContainer>
  )
}

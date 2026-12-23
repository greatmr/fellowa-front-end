import { setRequestLocale } from 'next-intl/server'

import {
  getSession,
  readOptionalSessionToken,
} from '@/features/auth/server/session'
import { CreatorDashboard } from '@/features/dashboard/components/creator-dashboard'
import {
  loadDashboard,
  startDashboardReads,
} from '@/features/dashboard/server/load-dashboard'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  // The reads start from the cookie while the session is validated; they are
  // used only when the validated session carries the same token.
  const hint = await readOptionalSessionToken()
  const reads = hint ? startDashboardReads(hint.token, hint.userId) : undefined
  const session = await getSession()
  if (!session) {
    return redirect({ href: '/auth', locale: locale as Locale })
  }
  if (!session.user.isVerified) {
    return redirect({ href: '/auth/verify-email', locale: locale as Locale })
  }
  const dashboard = await loadDashboard(
    session,
    reads && hint?.token === session.token ? reads : undefined
  )

  // The dashboard sets its own widths: full-width bands over a medium column.
  return <CreatorDashboard {...dashboard} />
}

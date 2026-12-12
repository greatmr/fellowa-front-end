import { setRequestLocale } from 'next-intl/server'

import { getSession } from '@/features/auth/server/session'
import { PaymentResultView, parsePaymentResult } from '@/features/checkout'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/**
 * Where the payment callback sends the browser (`PAYMENT_RESULT_URL`,
 * FE-PAY-01): `/checkout/result?result=paid|cancelled|failed|flagged|pending`.
 * The link is a hint; the view reads what the server holds.
 */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ result?: string | string[] }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const [session, { result }] = await Promise.all([getSession(), searchParams])
  if (!session) return redirect({ href: '/auth', locale: locale as Locale })
  return (
    <PaymentResultView
      viewerId={session.user.id}
      result={parsePaymentResult(result)}
    />
  )
}

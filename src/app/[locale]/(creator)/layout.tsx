import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { Suspense } from 'react'

import { AppLayout } from '@/components/layout/app-layout'
import { SidebarAccount } from '@/features/auth/components/sidebar-account'
import { getSession } from '@/features/auth/server/session'
import { ownPageHref as ownPageHrefOf } from '@/features/dashboard'
import { routing } from '@/i18n/routing'

/**
 * Creator frame (FE-SHELL-01; presentation Sidebar/Header @d843c3b).
 * Desktop: a 264px rail on the start side. Below `lg`: a top bar whose menu
 * opens the same sidebar in a drawer. The templates of `(signed-in)` and `me`
 * animate each page in.
 * The session gate is one level down, in `(signed-in)/layout.tsx`: `/me`
 * sits beside it with its own sign-in check, which keeps `returnTo=/me`
 * (FE-PAGE-06). Layouts and pages render in parallel, so a gate here would
 * race the page's redirect and could drop it. Session validation streams at
 * request time.
 */
export default async function CreatorLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)

  if (!hasLocale(routing.locales, locale)) notFound()
  const t = await getTranslations('common')

  return (
    <Suspense
      fallback={
        <main
          id="main-content"
          tabIndex={-1}
          role="status"
          className="mx-auto flex min-h-dvh items-center px-6"
        >
          {t('loading')}
        </main>
      }
    >
      <CreatorFrame>{children}</CreatorFrame>
    </Suspense>
  )
}

/**
 * The frame with the signed-in creator's own public page for "View my page";
 * the one place that decides that link, for the sidebar and the account menu.
 * `getSession` is request-cached: the gate above has already read it, so this
 * adds no request.
 */
async function CreatorFrame({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  // No alias: no item; otherwise `/me`, which previews an unpublished
  // page (`ownPageHref`).
  const ownPageHref = session ? ownPageHrefOf(session.user) : undefined

  return (
    <AppLayout
      account={<SidebarAccount ownPageHref={ownPageHref} />}
      ownPageHref={ownPageHref}
    >
      {children}
    </AppLayout>
  )
}

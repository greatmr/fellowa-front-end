import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { CreatorPageView } from '@/features/creator-page/components/creator-page-view'
import { creatorPageTab } from '@/features/creator-page/lib/tabs'
import { loadCreatorPage } from '@/features/creator-page/server/load-creator-page'
import { viewsOwnPage } from '@/features/creator-page/server/views-own-page'
import { OWN_PAGE_PATH } from '@/features/dashboard'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

/**
 * Public creator page (FE-PAGE-01/03), `/creators/:id` per C-9. Readable by
 * anyone; following or joining a tier asks an anonymous visitor to sign in.
 * `?tab=tiers` opens the Tiers tab (the post reader's gate, FE-CONT-01). The
 * signed-in owner is sent to their own page, `/me` (FE-PAGE-04), with the tab.
 */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const [{ tab }, ownPage] = await Promise.all([searchParams, viewsOwnPage(id)])
  if (ownPage) {
    return redirect({
      href: {
        pathname: OWN_PAGE_PATH,
        query: typeof tab === 'string' ? { tab } : {},
      },
      locale: locale as Locale,
    })
  }

  const data = await loadCreatorPage(id)
  if (!data) notFound()

  return (
    <div className="mx-auto max-w-public px-4 py-8 sm:px-6 sm:py-10">
      <CreatorPageView {...data} initialTab={creatorPageTab(tab)} />
    </div>
  )
}

import { SquarePenIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { CreatorIdentityRow } from '@/features/dashboard/components/creator-identity-row'
import { PublicAddressRow } from '@/features/dashboard/components/public-address-row'
import { PublishBanner } from '@/features/dashboard/components/publish-banner'
import { PublishPageProvider } from '@/features/dashboard/components/publish-page-provider'
import { RecentPosts } from '@/features/dashboard/components/recent-posts'
import { SetupChecklist } from '@/features/dashboard/components/setup-checklist'
import { publicPageAddress } from '@/features/dashboard/lib/public-address'
import type { DashboardData } from '@/features/dashboard/server/load-dashboard'
import { Link } from '@/i18n/navigation'
import { env } from '@/lib/env'
import { usernameLink } from '@/lib/username-link'

/**
 * Creator dashboard, home tab (FE-STUDIO-01/02/03; CP-01, CP-04;
 * presentation `DashboardView` @ d843c3b): the publish banner and identity
 * band at full width, then the dashboard column (the medium page width):
 * the heading with "edit page", the username link (FQ-37; none before the
 * page has a username, which the publish banner asks for), the setup
 * checklist and recent posts. The banner and the checklist share one publish action. No
 * earnings or audience cards: the design has none, and nothing here computes
 * money. Out (FQ-27, FQ-2/FQ-3): the other tabs, the "more" button, likes
 * and comments, the stream overlay and the goal card.
 */
export function CreatorDashboard({
  viewerId,
  facts,
  identity,
  recentPosts,
  heading,
}: DashboardData & { heading: ReactNode }) {
  const t = useTranslations('panel.dashboard')
  // Post reader links stay under `/creators/:id`; the page's own link to
  // share is the username link.
  const address = publicPageAddress(env.NEXT_PUBLIC_APP_URL, viewerId)
  const link =
    facts.username === null
      ? null
      : usernameLink(env.NEXT_PUBLIC_APP_URL, facts.username)

  return (
    <PublishPageProvider viewerId={viewerId}>
      <div className="grid gap-8">
        <div>
          <PublishBanner viewerId={viewerId} facts={facts} />
          <CreatorIdentityRow identity={identity} />
        </div>
        <PageContainer width="medium" className="grid gap-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {heading}
            {/* No page editor yet: settings holds the name, photo and cover
                (same rule as the checklist's first step). */}
            <Button asChild size="sm" variant="outline">
              <Link href="/settings">
                <SquarePenIcon aria-hidden />
                {t('editPage')}
              </Link>
            </Button>
          </div>
          {link === null ? null : (
            <PublicAddressRow
              display={link.display}
              url={link.url}
              isPublished={facts.isPublished}
            />
          )}
          <SetupChecklist facts={facts} />
          <RecentPosts
            result={recentPosts}
            pageUrl={address.url}
            isPublished={facts.isPublished}
          />
        </PageContainer>
      </div>
    </PublishPageProvider>
  )
}

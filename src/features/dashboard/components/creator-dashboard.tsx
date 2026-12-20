import { useTranslations } from 'next-intl'

import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { CreatorIdentityRow } from '@/features/dashboard/components/creator-identity-row'
import { DashboardGoalProvider } from '@/features/dashboard/components/dashboard-goal-provider'
import { GoalManagementCard } from '@/features/dashboard/components/goal-management-card'
import { PublishBanner } from '@/features/dashboard/components/publish-banner'
import { PublishPageProvider } from '@/features/dashboard/components/publish-page-provider'
import { RecentPosts } from '@/features/dashboard/components/recent-posts'
import { SetupChecklist } from '@/features/dashboard/components/setup-checklist'
import {
  EarnCardProvider,
  SetGoalButton,
  WaysToEarnCard,
} from '@/features/dashboard/components/ways-to-earn'
import {
  OWN_PAGE_PATH,
  publicPageAddress,
} from '@/features/dashboard/lib/public-address'
import type { DashboardData } from '@/features/dashboard/server/load-dashboard'
import { Link } from '@/i18n/navigation'
import { env } from '@/lib/env'
import { usernameLink } from '@/lib/username-link'

/**
 * Creator dashboard, home tab (FE-STUDIO-01…05; CP-01, CP-04;
 * presentation `DashboardView` @ af4966f): the publish banner and identity
 * band at full width, then the dashboard column (the medium page width):
 * the «home» heading with "edit page" (the owner's page, where the
 * edit-profile dialog lives), the welcome card with the username link
 * (FQ-37) and the four steps, the "ways to earn" card, the goal card (FQ-38,
 * shown once a goal is live) and recent posts. The banner and the welcome card
 * share one publish action; the earn card, the heading's goal button and the
 * goal card share one goal and one goal dialog. No
 * earnings or audience cards: the design has none, and nothing here computes
 * money. Out (FQ-27): the other tabs, the "more" button, the stream overlay.
 */
export function CreatorDashboard({
  viewerId,
  facts,
  identity,
  recentPosts,
  ownGoal,
}: DashboardData) {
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
      <DashboardGoalProvider
        viewerId={viewerId}
        hasPage={facts.username !== null}
        initial={ownGoal}
      >
        <EarnCardProvider>
          {/* The prototype's main has 8px above a view; the shell's has more. */}
          <div className="-mt-4 lg:-mt-6">
            <PublishBanner facts={facts} />
            <CreatorIdentityRow identity={identity} />
            <PageContainer
              width="medium"
              className="grid grid-cols-1 gap-8 pt-8"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-title-sm font-bold text-foreground sm:text-title">
                  {t('identity.home')}
                </h2>
                <div className="flex items-center gap-2">
                  <SetGoalButton />
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="bg-card"
                  >
                    <Link href={OWN_PAGE_PATH}>{t('editPage')}</Link>
                  </Button>
                </div>
              </div>
              <SetupChecklist facts={facts} link={link} />
              <WaysToEarnCard hasTier={facts.hasTier} />
              <GoalManagementCard />
              <RecentPosts
                result={recentPosts}
                pageUrl={address.url}
                isPublished={facts.isPublished}
              />
            </PageContainer>
          </div>
        </EarnCardProvider>
      </DashboardGoalProvider>
    </PublishPageProvider>
  )
}

import { useTranslations } from 'next-intl'

import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { PublishButton } from '@/features/dashboard/components/publish-button'
import {
  publishBlockedBy,
  publishBlockedMessageKey,
} from '@/features/dashboard/lib/setup-steps'
import { OWN_PAGE_PATH } from '@/features/dashboard/lib/public-address'
import type { SetupFacts } from '@/features/dashboard/types/dashboard'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

/**
 * Publish-status banner (presentation `DashboardView` :223-262 @ a20b536): a
 * full-width band with a bottom border, its content in the dashboard column.
 * Unpublished: the publish action, held back with its reason until the page
 * has a username and a tier (CP-05), with the address step (FE-ONB-02,
 * FQ-20) offered when the username is missing. Published: the owner's page
 * (`/me`, the prototype's `profile-me`), as designed (presentation
 * `DashboardView` :243-275 @ af4966f). Must sit inside `PublishPageProvider`.
 */
export function PublishBanner({ facts }: { facts: SetupFacts }) {
  const t = useTranslations('panel.dashboard')
  const blockedBy = publishBlockedBy(facts)
  const blockedKey = publishBlockedMessageKey(blockedBy)

  return (
    <section
      aria-label={t('banner.label')}
      className={cn(
        'border-b py-3 transition-colors',
        facts.isPublished
          ? 'bg-card shadow-2xs'
          : 'border-ink-900/10 bg-ink-100/80 dark:border-white/10 dark:bg-ink-800/75'
      )}
    >
      <PageContainer
        width="medium"
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <p
          className={cn(
            'text-label font-medium',
            facts.isPublished
              ? 'text-ink-700 dark:text-ink-200'
              : 'text-ink-800 dark:text-ink-100'
          )}
        >
          {facts.isPublished ? t('banner.published') : t('banner.unpublished')}
        </p>
        {facts.isPublished ? (
          <Button asChild size="sm" variant="outline">
            <Link href={OWN_PAGE_PATH}>{t('identity.viewPage')}</Link>
          </Button>
        ) : (
          <div className="flex flex-wrap items-start gap-2">
            {blockedBy === 'username' ? (
              <Button asChild size="sm" variant="outline">
                <Link
                  href={{
                    pathname: '/auth/url',
                    query: { returnTo: '/dashboard' },
                  }}
                >
                  {t('chooseUsername')}
                </Link>
              </Button>
            ) : null}
            <PublishButton
              withIcon
              blocked={blockedBy !== null}
              blockedReason={blockedKey ? t(blockedKey) : null}
            />
          </div>
        )}
      </PageContainer>
    </section>
  )
}

import { useTranslations } from 'next-intl'

import { PageContainer } from '@/components/layout/page-container'
import type { CreatorIdentity } from '@/features/dashboard/types/dashboard'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

/**
 * The owner's identity band (presentation `DashboardView` :277-363 @
 * af4966f): a full-width band with the page's name centred as the page's
 * heading and the tabs centred under it. The page is named by its public
 * name, then the owner's own display name (this view is the owner's alone),
 * then `@alias`. Tabs: home (this page) and memberships, a link to `/tiers`
 * (FQ-27); the collections tab only announces a later version in the
 * prototype and shop and recommendations are switched off there, so none of
 * the three is ported (FQ-27). No avatar and no `@alias` line: the design
 * has neither (FQ-29 default).
 */
export function CreatorIdentityRow({
  identity,
}: {
  identity: CreatorIdentity
}) {
  const t = useTranslations('panel.dashboard.identity')
  const name =
    identity.pageName ??
    identity.displayName ??
    (identity.alias ? `@${identity.alias}` : null)

  return (
    <section
      aria-labelledby="creator-identity-name"
      className="border-b bg-card pt-8 text-center"
    >
      <PageContainer width="medium">
        <h1
          id="creator-identity-name"
          className="text-headline font-bold tracking-tight break-words text-foreground sm:text-display"
        >
          <bdi>{name ?? t('unnamed')}</bdi>
        </h1>
        <nav
          aria-label={t('tabsLabel')}
          className="mt-5 flex items-center justify-center gap-6 overflow-x-auto text-body sm:gap-8"
        >
          <Link
            href="/dashboard"
            aria-current="page"
            className={tabClass(true)}
          >
            {t('home')}
          </Link>
          <Link href="/tiers" className={tabClass(false)}>
            {t('memberships')}
          </Link>
        </nav>
      </PageContainer>
    </section>
  )
}

function tabClass(active: boolean) {
  return cn(
    'border-b-2 pb-1.5 whitespace-nowrap transition-all duration-150 select-none active:scale-95 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
    active
      ? 'border-primary font-semibold text-primary'
      : 'border-transparent text-muted-foreground hover:text-foreground'
  )
}

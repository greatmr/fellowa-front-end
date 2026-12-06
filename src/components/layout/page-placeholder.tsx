import { ConstructionIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/layout/page-header'

export type PanelPage =
  | 'dashboard'
  | 'posts'
  | 'composer'
  | 'tiers'
  | 'audience'
  | 'payouts'
  | 'payments'
  | 'settings'
  | 'explore'
  | 'feed'
  | 'chats'
  | 'notifications'
  | 'ownPage'

/**
 * Stand-in body for a creator route whose screen is a later FE-… task. It
 * renders the real page title so the frame can be reviewed, and says plainly
 * that the screen is not built — never fake data.
 */
/** The dashboard and `/me` are real screens, so they have no placeholder. */
export function PagePlaceholder({
  page,
}: {
  page: Exclude<PanelPage, 'dashboard' | 'ownPage'>
}) {
  const t = useTranslations('panel')

  return (
    <>
      <PageHeader
        title={t(`pages.${page}.title`)}
        category={t(`pages.${page}.category`)}
      />
      <EmptyState
        icon={<ConstructionIcon />}
        title={t('placeholder.title')}
        description={t('placeholder.body')}
      />
    </>
  )
}

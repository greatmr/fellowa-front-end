'use client'

import { BarChart3 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { Button } from '@/components/ui/button'
import { CopyLinkButton } from '@/features/creator-page'

/** The design's empty reports (`PayoutsView.tsx:1019-1028`). */
export function ReportsEmpty({ shareUrl }: { shareUrl: string | null }) {
  const t = useTranslations('payouts.empty')
  return (
    <EmptyState
      icon={<BarChart3 strokeWidth={1.5} />}
      title={t('title')}
      description={t('body')}
      action={
        <CopyLinkButton
          url={shareUrl}
          label={t('action')}
          variant="default"
          messages={{ copied: t('copied'), failed: t('copyFailed') }}
        />
      }
    />
  )
}

/** The design's failed reports (`PayoutsView.tsx:1010-1017`). */
export function ReportsError({
  retrying,
  onRetry,
}: {
  retrying: boolean
  onRetry: () => void
}) {
  const t = useTranslations('payouts.loadError')
  const tCommon = useTranslations('common')
  return (
    <ErrorState
      title={t('title')}
      description={t('body')}
      action={
        <Button type="button" disabled={retrying} onClick={onRetry}>
          {tCommon('retry')}
        </Button>
      }
    />
  )
}

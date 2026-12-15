'use client'

import { useTranslations } from 'next-intl'

import { ErrorState } from '@/components/common/error-state'
import { Button } from '@/components/ui/button'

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

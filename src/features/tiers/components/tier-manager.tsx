'use client'

import { useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ErrorState } from '@/components/common/error-state'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { useTiersWithArchivedQuery } from '@/features/tiers/api/tier-hooks'
import { TierCard } from '@/features/tiers/components/tier-card'
import { TierEmptyState } from '@/features/tiers/components/tier-empty-state'
import { TierListSkeleton } from '@/features/tiers/components/tier-skeletons'
import { TierGuideDialog } from '@/features/tiers/components/tier-guide-dialog'
import { useRouter } from '@/i18n/navigation'

/**
 * The plans list (presentation `TiersView` @ 4de7f73): the cards or the empty
 * state and the setup guide. A plan opens on its own route, `/tiers/:id` and
 * `/tiers/new` (`TierEditor`). Archived tiers stay in the list (BE-TIER-09).
 */
export function TierManager({ viewerId }: { viewerId: number }) {
  const t = useTranslations('tiers')
  const tCommon = useTranslations('common')
  const tPanel = useTranslations('panel')
  const router = useRouter()
  const tiers = useTiersWithArchivedQuery(viewerId)
  const empty = tiers.isSuccess && tiers.data.length === 0
  const [guideOpen, setGuideOpen] = useState(false)
  // Remounts the guide so each opening starts fresh.
  const [openings, setOpenings] = useState(0)

  function openGuide() {
    setOpenings((count) => count + 1)
    setGuideOpen(true)
  }

  /** The design opens the builder only when there is no plan yet. */
  function finishGuide() {
    setGuideOpen(false)
    if (empty) router.push('/tiers/new')
  }

  return (
    <div className="space-y-6">
      <div
        data-testid="tiers-list-header"
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <PageHeader
          title={tPanel('pages.tiers.title')}
          description={t('overviewHint')}
          className="mb-0"
        />
        <div className="flex items-center gap-2.5">
          {/* Same height as the create button: a deliberate deviation from
              the design's sm (36px) beside default (40px), FE-TIER-05. */}
          <Button type="button" variant="outline" onClick={openGuide}>
            <Sparkles aria-hidden />
            {t('openGuide')}
          </Button>
          {/* No plans yet: the primary call to action opens the guide. */}
          <Button
            type="button"
            onClick={() => (empty ? openGuide() : router.push('/tiers/new'))}
          >
            <Plus aria-hidden strokeWidth={2.5} />
            {empty ? t('createFirst') : t('create')}
          </Button>
        </div>
      </div>

      {tiers.isPending ? (
        <TierListSkeleton />
      ) : tiers.isError ? (
        <ErrorState
          title={t('loadError')}
          action={
            <Button type="button" onClick={() => void tiers.refetch()}>
              {tCommon('retry')}
            </Button>
          }
        />
      ) : tiers.data.length === 0 ? (
        <TierEmptyState onStartGuide={openGuide} />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {tiers.data.map((tier) => (
            <TierCard
              key={tier.id}
              tier={tier}
              onEdit={(target) => router.push(`/tiers/${target.id}`)}
            />
          ))}
        </div>
      )}

      <p className="rounded-md border bg-muted/60 p-4 text-label leading-6 text-muted-foreground">
        <strong className="font-semibold text-foreground">
          {t('priceNote.label')}
        </strong>{' '}
        {t('priceNote.body')}
      </p>

      <TierGuideDialog
        key={openings}
        open={guideOpen}
        hasTiers={!empty}
        onFinish={finishGuide}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  )
}

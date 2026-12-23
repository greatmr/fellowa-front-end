'use client'

import { useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { ErrorState } from '@/components/common/error-state'
import { useFormatMoney } from '@/components/common/money'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import {
  useDeleteTierMutation,
  useReopenTierMutation,
  useTierQuery,
  useTierRolesQuery,
  useTiersWithArchivedQuery,
} from '@/features/tiers/api/tier-hooks'
import { TierBuilder } from '@/features/tiers/components/tier-builder'
import { TierCard } from '@/features/tiers/components/tier-card'
import { TierDeleteDialog } from '@/features/tiers/components/tier-delete-dialog'
import { TierEmptyState } from '@/features/tiers/components/tier-empty-state'
import {
  TierBuilderSkeleton,
  TierListSkeleton,
} from '@/features/tiers/components/tier-skeletons'
import { TierGuideDialog } from '@/features/tiers/components/tier-guide-dialog'
import { draftFromTier, emptyTierDraft } from '@/features/tiers/lib/tier-draft'
import { MIN_TIER_PRICE_TOMAN } from '@/features/tiers/schemas/tier'
import type { Tier, TierDetail } from '@/features/tiers/types/tier'

/** `tierId` null creates; otherwise the builder loads that tier itself (`GET /tire/:id`). */
type Builder = { key: number; tierId: number | null }

/**
 * The tiers page (presentation `TiersView` @ 4de7f73): the list or its
 * empty state, the full-page builder in place of the list while open, the
 * setup guide and the delete dialog. Archived tiers stay in the list
 * (BE-TIER-09).
 */
export function TierManager({ viewerId }: { viewerId: number }) {
  const t = useTranslations('tiers')
  const tCommon = useTranslations('common')
  const tPanel = useTranslations('panel')
  const formatMoney = useFormatMoney()
  const tiers = useTiersWithArchivedQuery(viewerId)
  const roles = useTierRolesQuery(viewerId)
  const remove = useDeleteTierMutation(viewerId)
  const reopen = useReopenTierMutation(viewerId)
  const empty = tiers.isSuccess && tiers.data.length === 0
  const [builder, setBuilder] = useState<Builder | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Tier | null>(null)
  // Remounts the builder and the guide so each opening starts fresh.
  const [openings, setOpenings] = useState(0)

  function openBuilder(tierId: number | null) {
    setOpenings((count) => count + 1)
    setBuilder({ key: openings + 1, tierId })
  }

  function openGuide() {
    setOpenings((count) => count + 1)
    setGuideOpen(true)
  }

  /** The design opens the builder only when there is no plan yet. */
  function finishGuide() {
    setGuideOpen(false)
    if (empty) openBuilder(null)
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const title = deleteTarget.title
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        setBuilder(null)
        toast.info(t('deletedToast', { title }))
      },
    })
  }

  function reopenTier(tier: Tier) {
    const reopened = () => {
      // The open builder reads the tier itself: the write refreshes it.
      toast.success(t('builder.reopenedToast', { title: tier.title }))
    }
    reopen.mutate(tier.id, {
      onSuccess: reopened,
      onError: (error) => {
        // Already active (another tab won the race): the list catches up.
        if (error.code === 'TIER_NOT_ARCHIVED') {
          reopened()
          void tiers.refetch()
        } else if (error.code === 'TIER_PRICE_BELOW_MINIMUM') {
          toast.error(
            t('builder.reopenBelowMinimum', {
              amount: formatMoney(MIN_TIER_PRICE_TOMAN),
            })
          )
        } else if (error.status === 401) {
          toast.error(t('builder.sessionExpired'))
        } else {
          toast.error(t('builder.reopenError'))
        }
      },
    })
  }

  const deleteDialog = (
    <TierDeleteDialog
      tier={deleteTarget}
      pending={remove.isPending}
      failed={remove.isError}
      onConfirm={confirmDelete}
      onClose={() => setDeleteTarget(null)}
    />
  )

  if (builder) {
    const shared = {
      viewerId,
      roles,
      onClose: () => setBuilder(null),
      onDelete: (tier: TierDetail) => {
        remove.reset()
        setDeleteTarget(tier)
      },
      onReopen: reopenTier,
      reopening: reopen.isPending,
    }
    return (
      <>
        {builder.tierId === null ? (
          <TierBuilder
            key={builder.key}
            {...shared}
            saved={null}
            initialDraft={emptyTierDraft()}
          />
        ) : (
          <EditTierBuilder
            key={builder.key}
            tierId={builder.tierId}
            {...shared}
          />
        )}
        {deleteDialog}
      </>
    )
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
            onClick={() => (empty ? openGuide() : openBuilder(null))}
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
              onEdit={(target) => openBuilder(target.id)}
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
      {deleteDialog}
    </div>
  )
}

type BuilderProps = Omit<
  React.ComponentProps<typeof TierBuilder>,
  'saved' | 'initialDraft'
>

/**
 * The edit page: it loads its own tier from `GET /tire/:id` (BE-TIER-12), not
 * from the list, and shows the skeleton until it has it.
 */
function EditTierBuilder({
  tierId,
  ...props
}: BuilderProps & { tierId: number }) {
  const t = useTranslations('tiers')
  const tCommon = useTranslations('common')
  const tier = useTierQuery(props.viewerId, tierId)
  if (tier.isPending) return <TierBuilderSkeleton />
  if (tier.isError) {
    return (
      <ErrorState
        title={t('loadError')}
        action={
          <div className="flex gap-2">
            <Button type="button" onClick={() => void tier.refetch()}>
              {tCommon('retry')}
            </Button>
            <Button type="button" variant="outline" onClick={props.onClose}>
              {t('builder.back')}
            </Button>
          </div>
        }
      />
    )
  }
  return (
    <TierBuilder
      {...props}
      saved={tier.data}
      initialDraft={draftFromTier(tier.data)}
    />
  )
}

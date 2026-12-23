'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { ErrorState } from '@/components/common/error-state'
import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import {
  useDeleteTierMutation,
  useReopenTierMutation,
  useTierQuery,
  useTierRolesQuery,
} from '@/features/tiers/api/tier-hooks'
import { TierBuilder } from '@/features/tiers/components/tier-builder'
import { TierDeleteDialog } from '@/features/tiers/components/tier-delete-dialog'
import { TierBuilderSkeleton } from '@/features/tiers/components/tier-skeletons'
import { draftFromTier, emptyTierDraft } from '@/features/tiers/lib/tier-draft'
import { MIN_TIER_PRICE_TOMAN } from '@/features/tiers/schemas/tier'
import type { Tier, TierDetail } from '@/features/tiers/types/tier'
import { useRouter } from '@/i18n/navigation'

/**
 * `/tiers/new` and `/tiers/:id`: the full-page builder as a route of its own
 * (owner review 2026-12-23), so a refresh stays on the same plan instead of
 * returning to the list. An existing plan loads itself from `GET /tire/:id`
 * (BE-TIER-12) behind a skeleton; closing, saving and deleting go back to
 * `/tiers`.
 */
export function TierEditor({
  viewerId,
  tierId,
}: {
  viewerId: number
  /** `null` creates a plan. */
  tierId: number | null
}) {
  const t = useTranslations('tiers')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const formatMoney = useFormatMoney()
  const roles = useTierRolesQuery(viewerId)
  const remove = useDeleteTierMutation(viewerId)
  const reopen = useReopenTierMutation(viewerId)
  const tier = useTierQuery(viewerId, tierId ?? 0)
  const [deleteTarget, setDeleteTarget] = useState<Tier | null>(null)

  const goToList = () => router.push('/tiers')

  function confirmDelete() {
    if (!deleteTarget) return
    const title = deleteTarget.title
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        toast.info(t('deletedToast', { title }))
        goToList()
      },
    })
  }

  function reopenTier(target: Tier) {
    const reopened = () => {
      // The open builder reads the tier itself: the write refreshes it.
      toast.success(t('builder.reopenedToast', { title: target.title }))
    }
    reopen.mutate(target.id, {
      onSuccess: reopened,
      onError: (error) => {
        // Already active (another tab won the race): the read catches up.
        if (error.code === 'TIER_NOT_ARCHIVED') {
          reopened()
          void tier.refetch()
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

  const shared = {
    viewerId,
    roles,
    onClose: goToList,
    onDelete: (target: TierDetail) => {
      remove.reset()
      setDeleteTarget(target)
    },
    onReopen: reopenTier,
    reopening: reopen.isPending,
  }

  let body
  if (tierId === null) {
    body = (
      <TierBuilder {...shared} saved={null} initialDraft={emptyTierDraft()} />
    )
  } else if (tier.isPending) {
    body = <TierBuilderSkeleton />
  } else if (tier.isError) {
    body = (
      <ErrorState
        title={t('loadError')}
        action={
          <div className="flex gap-2">
            <Button type="button" onClick={() => void tier.refetch()}>
              {tCommon('retry')}
            </Button>
            <Button type="button" variant="outline" onClick={goToList}>
              {t('builder.back')}
            </Button>
          </div>
        }
      />
    )
  } else {
    body = (
      <TierBuilder
        {...shared}
        saved={tier.data}
        initialDraft={draftFromTier(tier.data)}
      />
    )
  }

  return (
    <>
      {body}
      <TierDeleteDialog
        tier={deleteTarget}
        pending={remove.isPending}
        failed={remove.isError}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  )
}

'use client'

import { PencilIcon, PlusIcon, TargetIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { ErrorState } from '@/components/common/error-state'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useOwnGoalQuery } from '@/features/creator-page/api/goal-hooks'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'

import { GoalCard } from './goal-card'
import { GoalDialog } from './goal-dialog'

/**
 * The owner's goal on `/me` (FQ-38; presentation `CreatorGoalCard` owner
 * mode @ af4966f): `GET /user/goal`, so a hidden goal shows with a "hidden
 * from visitors" badge; "edit" opens the goal dialog. Without a goal, an
 * empty card offers to create one with the same dialog. Saving or deleting
 * updates the cached goal, so the card follows at once.
 */
export function OwnGoalCard({
  viewerId,
  initial,
}: {
  viewerId: number
  /** What the server read with the page; `null` when it could not. */
  initial: { goal: CreatorGoal | null } | null
}) {
  const t = useTranslations('creatorPage.goal')
  const tCommon = useTranslations('common')
  const query = useOwnGoalQuery(viewerId, initial)
  // A counter, so each opening mounts a fresh form.
  const [opened, setOpened] = useState(0)
  const [open, setOpen] = useState(false)

  function openDialog() {
    setOpened((count) => count + 1)
    setOpen(true)
  }

  let card
  if (query.isPending) {
    card = <Skeleton className="h-44 w-full rounded-card" />
  } else if (query.isError) {
    card = (
      <Card className="p-5">
        <ErrorState
          title={t('unavailable')}
          className="py-4"
          action={
            <Button
              size="sm"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {tCommon('retry')}
            </Button>
          }
        />
      </Card>
    )
  } else if (query.data === null) {
    card = (
      <Card className="items-center gap-0 border-dashed p-5 text-center shadow-none">
        <span className="flex size-10 items-center justify-center rounded-md bg-muted text-foreground">
          <TargetIcon aria-hidden className="size-5" />
        </span>
        <h2 className="mt-3 text-body font-bold text-foreground">
          {t('emptyTitle')}
        </h2>
        <p className="mt-1 max-w-xs text-caption leading-relaxed text-muted-foreground">
          {t('emptyBody')}
        </p>
        <Button size="sm" className="mt-4" onClick={openDialog}>
          <PlusIcon aria-hidden />
          {t('create')}
        </Button>
      </Card>
    )
  } else {
    card = (
      <GoalCard
        goal={query.data}
        hiddenBadge
        action={
          <Button
            size="sm"
            variant="ghost"
            className="h-auto px-2 py-1 text-link"
            aria-label={t('editLabel')}
            onClick={openDialog}
          >
            <PencilIcon aria-hidden />
            {t('edit')}
          </Button>
        }
      />
    )
  }

  return (
    <>
      {card}
      {opened > 0 ? (
        <GoalDialog
          key={opened}
          viewerId={viewerId}
          goal={query.data ?? null}
          open={open}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

/**
 * The owner's goal as visitors see it, for the visitor preview on `/me`
 * (FE-PAGE-06): the same cached goal as `OwnGoalCard`, so an edit made a
 * moment ago shows, and only when it is visible to visitors. If nothing is
 * cached yet (the server could not read it), the query still reads it once.
 */
export function OwnGoalAsVisitor({
  viewerId,
  initial,
}: {
  viewerId: number
  initial: { goal: CreatorGoal | null } | null
}) {
  // Switching the preview fetches nothing: it shows what is cached.
  const query = useOwnGoalQuery(viewerId, initial, false)
  return query.data?.isVisible ? <GoalCard goal={query.data} /> : null
}

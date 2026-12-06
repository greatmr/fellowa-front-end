'use client'

import { PlusIcon, TargetIcon } from 'lucide-react'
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
import { SupportCard } from './support-card'

/**
 * The owner's goal on `/me` (FQ-38; presentation `CreatorGoalCard` owner
 * mode @ af4966f): `GET /user/goal`. A goal visitors see shows as they see
 * it, with the owner's «edit». No goal, or one hidden from visitors, shows
 * the design's dashed «no active goal» card (:21-46), whose button opens the
 * goal dialog on that goal when there is one (as the prototype opens its
 * modal on the inactive goal). Saving or deleting updates the cached goal,
 * so the card follows at once.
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
    card = <Skeleton className="h-44 w-full rounded-md" />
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
  } else if (query.data === null || !query.data.isVisible) {
    card = (
      <div className="rounded-md border border-dashed border-ink-900/18 bg-card p-5 text-center transition-colors hover:border-brand-500/50 dark:border-white/15">
        <span className="mx-auto flex size-10 items-center justify-center rounded-md bg-ink-900/5 text-ink-700 dark:bg-white/6 dark:text-ink-200">
          <TargetIcon aria-hidden className="size-5" />
        </span>
        {/* 14.5px: the prototype's empty-goal title (:29). */}
        <h2 className="mt-3 text-[0.90625rem] font-bold text-foreground">
          {t('emptyTitle')}
        </h2>
        <p className="mx-auto mt-1 max-w-xs text-label leading-relaxed text-muted-foreground">
          {t('emptyBody')}
        </p>
        <Button
          size="sm"
          className="mt-4 px-4 text-label has-[>svg]:px-4 [&_svg]:size-3.5"
          onClick={openDialog}
        >
          <PlusIcon aria-hidden />
          {t('create')}
        </Button>
      </div>
    )
  } else {
    card = <GoalCard goal={query.data} onEdit={openDialog} />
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
 * The side column as visitors see it, for the visitor preview on `/me`
 * (FE-PAGE-06): the owner's goal from the same cache as `OwnGoalCard` (so
 * an edit made a moment ago shows), only when visitors see it, above the
 * support card (FQ-39) that names it. If nothing is cached yet (the server
 * could not read it), the query still reads it once.
 */
export function OwnGoalAsVisitor({
  viewerId,
  initial,
  supportName,
  inShell,
}: {
  viewerId: number
  initial: { goal: CreatorGoal | null } | null
  supportName: string
  inShell: boolean
}) {
  // Switching the preview fetches nothing: it shows what is cached.
  const query = useOwnGoalQuery(viewerId, initial, false)
  const goal = query.data?.isVisible ? query.data : null
  return (
    <>
      {goal ? <GoalCard goal={goal} /> : null}
      <SupportCard name={supportName} goal={goal} inShell={inShell} />
    </>
  )
}

'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'

import {
  type CreatorGoal,
  GoalDialog,
  type GoalIdea,
  useOwnGoalQuery,
} from '@/features/creator-page'

type DashboardGoal = {
  query: ReturnType<typeof useOwnGoalQuery>
  /** Shown to visitors: the design's `isActive` goal. */
  visibleGoal: CreatorGoal | null
  /**
   * The goal is known and the page can have one: until then nothing opens
   * the dialog, so a save never replaces a goal the creator was not shown.
   */
  ready: boolean
  /** Opens the one goal dialog on the goal, or as a new goal from an idea. */
  openGoalDialog: (idea?: GoalIdea) => void
}

const DashboardGoalContext = createContext<DashboardGoal | null>(null)

/**
 * The dashboard's goal (FQ-38; presentation `DashboardView` :78-110, :968-980
 * @ af4966f): one `GET /user/goal` cache entry, the same the owner's page
 * uses, read by the welcome card's goal step and the goal card, and the one
 * goal dialog both open. Saving or deleting updates the cache, so the step
 * and the card follow at once. An idea opens the dialog as a new goal; saving
 * it replaces the page's one goal (`PUT /user/goal`), hidden or not, as the
 * prototype's preset does.
 */
export function DashboardGoalProvider({
  viewerId,
  hasPage,
  initial,
  children,
}: {
  viewerId: number
  /**
   * The account has a page (a username). Without one `GET /user/goal`
   * answers 400 `USER_ALIAS_REQUIRED`, so it is not read: no goal yet.
   */
  hasPage: boolean
  /** What the server read with the page; `null` when it could not. */
  initial: { goal: CreatorGoal | null } | null
  children: ReactNode
}) {
  const query = useOwnGoalQuery(
    viewerId,
    hasPage ? initial : { goal: null },
    true,
    hasPage
  )
  // A counter, so each opening mounts a fresh form.
  const [opened, setOpened] = useState(0)
  const [open, setOpen] = useState(false)
  const [idea, setIdea] = useState<GoalIdea | null>(null)

  function openGoalDialog(next?: GoalIdea) {
    setIdea(next ?? null)
    setOpened((count) => count + 1)
    setOpen(true)
  }

  const visibleGoal = query.data?.isVisible ? query.data : null
  const ready = hasPage && query.isSuccess

  return (
    <DashboardGoalContext value={{ query, visibleGoal, ready, openGoalDialog }}>
      {children}
      {opened > 0 ? (
        <GoalDialog
          key={opened}
          viewerId={viewerId}
          // An idea is always a new goal, never an edit of a hidden one.
          goal={idea ? null : (query.data ?? null)}
          idea={idea}
          open={open}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </DashboardGoalContext>
  )
}

export function useDashboardGoal(): DashboardGoal {
  const value = useContext(DashboardGoalContext)
  if (!value) {
    throw new Error(
      'useDashboardGoal must be used inside DashboardGoalProvider'
    )
  }
  return value
}

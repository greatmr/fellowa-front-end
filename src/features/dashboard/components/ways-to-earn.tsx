'use client'

import { RocketIcon, TargetIcon, XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { createContext, useContext, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useDashboardGoal } from '@/features/dashboard/components/dashboard-goal-provider'
import { Link } from '@/i18n/navigation'

type EarnCard = { dismissed: boolean; dismiss: () => void }

const EarnCardContext = createContext<EarnCard | null>(null)

/**
 * Whether the creator closed the "ways to earn" card on this visit (the
 * design keeps it in component state, so it returns on the next visit).
 * Shared by the card and the home heading's goal button.
 */
export function EarnCardProvider({ children }: { children: ReactNode }) {
  const [dismissed, setDismissed] = useState(false)

  return (
    <EarnCardContext value={{ dismissed, dismiss: () => setDismissed(true) }}>
      {children}
    </EarnCardContext>
  )
}

function useEarnCard(): EarnCard {
  const value = useContext(EarnCardContext)
  if (!value) {
    throw new Error('useEarnCard must be used inside EarnCardProvider')
  }
  return value
}

const OPTION_ROW =
  'flex flex-col items-center justify-between gap-6 px-6 py-6 sm:px-7 sm:py-7 md:flex-row md:gap-8'
const PREVIEW =
  'pointer-events-none relative flex w-full shrink-0 items-center justify-center py-2 select-none md:w-75'

/**
 * "Ways to earn from your page" (presentation `DashboardView` :525-671 @
 * a20b536, FE-DASH-05): shown while the page has no active tier or no goal
 * shown to visitors, one row for each, each row going away as its thing
 * appears; the creator can close the card. The rows' mock-ups are decorative
 * and their figures illustrative, like the landing's. Must sit inside
 * `DashboardGoalProvider` and `EarnCardProvider`.
 */
export function WaysToEarnCard({ hasTier }: { hasTier: boolean }) {
  const t = useTranslations('panel.dashboard.earn')
  const { visibleGoal, ready, openGoalDialog } = useDashboardGoal()
  const { dismissed, dismiss } = useEarnCard()
  // Until the goal is read it is neither offered nor hidden.
  const showPlans = !hasTier
  const showGoal = ready && visibleGoal === null

  if (dismissed || (!showPlans && !showGoal)) return null

  return (
    <Card
      role="region"
      aria-labelledby="ways-to-earn-title"
      className="gap-0 overflow-hidden rounded-2xl p-0"
    >
      <div className="flex items-start justify-between gap-4 border-b px-6 py-5 sm:px-7 sm:py-6">
        <div className="space-y-1.5">
          <h3
            id="ways-to-earn-title"
            className="text-title-sm font-bold text-foreground"
          >
            {t('title')}
          </h3>
          <p className="max-w-2xl text-body leading-relaxed text-muted-foreground">
            {t('description')}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          title={t('dismissTitle')}
          aria-label={t('dismiss')}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-ink-400 transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <XIcon aria-hidden className="size-4" strokeWidth={2} />
        </button>
      </div>

      <div className="divide-y">
        {showPlans ? (
          <div className={OPTION_ROW}>
            <div className="w-full flex-1">
              <h4 className="text-subtitle font-bold text-foreground">
                {t('plans.title')}
              </h4>
              <p className="mt-2 max-w-md text-body leading-relaxed text-muted-foreground">
                {t('plans.body')}
              </p>
              <Button
                asChild
                variant="outline"
                className="mt-5 rounded-lg px-5 font-semibold"
              >
                <Link href="/tiers">{t('plans.action')}</Link>
              </Button>
            </div>
            <PlanPreview />
          </div>
        ) : null}

        {showGoal ? (
          <div className={OPTION_ROW}>
            <div className="w-full flex-1">
              <h4 className="text-subtitle font-bold text-foreground">
                {t('goal.title')}
              </h4>
              <p className="mt-2 max-w-md text-body leading-relaxed text-muted-foreground">
                {t('goal.body')}
              </p>
              <Button
                variant="outline"
                className="mt-5 rounded-lg px-5 font-semibold"
                onClick={() => openGoalDialog()}
              >
                {t('goal.action')}
              </Button>
            </div>
            <GoalPreview />
          </div>
        ) : null}
      </div>
    </Card>
  )
}

/**
 * The home heading's "set a funding goal" button: back once the card is
 * closed while the page still has no goal (`:365-377`).
 */
export function SetGoalButton() {
  const t = useTranslations('panel.dashboard.earn')
  const { visibleGoal, ready, openGoalDialog } = useDashboardGoal()
  const { dismissed } = useEarnCard()

  if (!dismissed || !ready || visibleGoal !== null) return null

  return (
    <Button
      size="sm"
      variant="outline"
      className="gap-1.5 bg-card"
      onClick={() => openGoalDialog()}
    >
      <TargetIcon aria-hidden className="size-3.5" />
      {t('setGoalHeader')}
    </Button>
  )
}

/** A membership level card over a faint tray (`:583-604`). */
function PlanPreview() {
  const t = useTranslations('panel.dashboard.earn.plans')

  return (
    <div aria-hidden className={PREVIEW}>
      <div className="relative flex min-h-34 w-69 items-center justify-center">
        <div className="h-22 w-full rounded-xl border bg-ink-50/70 dark:bg-ink-800/40" />
        <div className="absolute z-10 w-53 rounded-xl border bg-card p-4 shadow-float">
          <div className="h-2.5 w-24 rounded-full bg-ink-200 dark:bg-ink-700" />
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="numeric-price text-subtitle font-bold text-foreground">
              {t('sampleName')}
            </span>
            <span className="text-micro font-medium text-muted-foreground">
              {t('samplePeriod')}
            </span>
          </div>
          <div className="mt-3.5 flex h-8 w-full items-center justify-center rounded-lg bg-primary text-micro font-semibold text-primary-foreground shadow-2xs">
            {t('sampleJoin')}
          </div>
        </div>
      </div>
    </div>
  )
}

/** A goal card over a staggered layer (`:625-665`). */
function GoalPreview() {
  const t = useTranslations('panel.dashboard.earn.goal')

  return (
    <div aria-hidden className={PREVIEW}>
      <div className="relative w-69 pt-1 pb-2">
        <div className="mr-auto ml-6 flex w-51.5 items-center gap-2.5 rounded-xl border bg-card p-2.5 shadow-xs">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500 dark:bg-ink-700 dark:text-ink-300">
            <RocketIcon className="size-4.5" strokeWidth={1.8} />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-2 w-16 rounded-full bg-ink-200 dark:bg-ink-600" />
            <div className="h-1.5 w-24 rounded-full bg-ink-100 dark:bg-ink-700" />
          </div>
        </div>
        <div className="relative z-10 -mt-5 ml-auto w-58 rounded-xl border bg-card p-3.5 shadow-float">
          <div className="flex items-center gap-3">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-tile bg-linear-to-br from-brand-600 to-brand-700 text-white shadow-2xs">
              <TargetIcon className="size-6" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-micro font-semibold">
                <span className="text-muted-foreground">
                  {t('sampleLabel')}
                </span>
                <span className="numeric-price text-link">
                  {t('samplePercent')}
                </span>
              </div>
              <p className="mt-1 truncate text-label font-bold text-foreground">
                {t('sampleTitle')}
              </p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                <div className="h-full w-3/4 rounded-full bg-primary" />
              </div>
              <p className="numeric-price mt-1.5 text-label font-bold text-foreground">
                {t('sampleAmount')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

'use client'

import { ArrowUpRightIcon, SparklesIcon, TargetIcon } from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { useId, useState } from 'react'

import { Money } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { type CreatorGoal, goalProgressPercent } from '@/features/creator-page'
import { useDashboardGoal } from '@/features/dashboard/components/dashboard-goal-provider'
import { OWN_PAGE_PATH } from '@/features/dashboard/lib/public-address'
import { Link } from '@/i18n/navigation'

/** The design's black action buttons (`bg-black` → the inverse tone). */
const DARK_ACTION = 'gap-1.5 text-label font-semibold shadow-xs'

/**
 * The goal card (FQ-38; presentation `DashboardView` :667-766 @ a20b536,
 * FE-DASH-05): shown only while a goal is shown to visitors — the design
 * dropped the empty state, the illustration and the quick-start ideas; the
 * "ways to earn" card offers the goal until then. Header with the edit
 * action, then the goal. A goal hidden from visitors counts as not set, as
 * the prototype's inactive goal does. Not shown, by rule or contract: the
 * remaining amount (client-side money arithmetic), the supporter count (no
 * contract, FQ-40), the stream-overlay button (switched off in the
 * prototype; FQ-27). Must sit inside `DashboardGoalProvider`.
 */
export function GoalManagementCard() {
  const t = useTranslations('panel.dashboard.goal')
  const format = useFormatter()
  const { visibleGoal, ready, openGoalDialog } = useDashboardGoal()
  const titleId = useId()

  if (!visibleGoal) return null

  const percentText = format.number(goalProgressPercent(visibleGoal) / 100, {
    style: 'percent',
  })

  return (
    <Card
      role="region"
      className="gap-0 rounded-2xl p-6"
      aria-labelledby={titleId}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-brand-500/10 text-brand-600 ring-1 ring-brand-500/20 dark:bg-brand-400/10 dark:text-brand-300"
          >
            <TargetIcon className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id={titleId}
                className="text-body-lg font-semibold text-foreground"
              >
                {t('title')}
              </h3>
            </div>
            <p className="mt-1 text-label text-muted-foreground">
              {t('subtitle')}
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="dark"
          className={DARK_ACTION}
          disabled={!ready}
          onClick={() => openGoalDialog()}
        >
          <SparklesIcon aria-hidden className="size-3.5" />
          {t('edit')}
        </Button>
      </div>
      <ActiveGoal goal={visibleGoal} percentText={percentText} />
    </Card>
  )
}

/** The goal visitors see: framed image, title, text, progress and amounts. */
function ActiveGoal({
  goal,
  percentText,
}: {
  goal: CreatorGoal
  percentText: string
}) {
  const t = useTranslations('panel.dashboard.goal')
  const percent = goalProgressPercent(goal)
  // The URL that failed, so a new image gets a fresh try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imageUrl = goal.imageUrl !== failedUrl ? goal.imageUrl : null

  return (
    <div className="mt-5 rounded-2xl border bg-linear-to-b from-ink-50/40 via-card to-card p-5 shadow-xs dark:from-ink-800/30">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        {imageUrl ? (
          <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-tile border border-ink-900/10 bg-ink-950 shadow-xs sm:w-44 dark:border-white/10">
            {/* The bucket host is not in `images.remotePatterns`; served as is. */}
            <Image
              src={imageUrl}
              alt=""
              fill
              unoptimized
              referrerPolicy="no-referrer"
              onError={() => setFailedUrl(goal.imageUrl)}
              className="object-cover"
            />
          </div>
        ) : null}

        <div className="w-full min-w-0 flex-1">
          <h4 dir="auto" className="text-body-lg font-semibold text-foreground">
            {goal.title}
          </h4>
          {goal.description ? (
            <p
              dir="auto"
              className="mt-1 line-clamp-2 text-label leading-relaxed text-muted-foreground"
            >
              {goal.description}
            </p>
          ) : null}

          <div className="mt-4 space-y-2.5">
            <div
              role="progressbar"
              aria-label={t('progressLabel')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-valuetext={percentText}
              className="h-2.5 w-full overflow-hidden rounded-full border border-ink-900/5 bg-ink-200/70 dark:border-white/5 dark:bg-ink-800"
            >
              <div
                className="h-full rounded-full from-brand-600 via-violet-600 to-money-500 shadow-xs motion-safe:transition-[width] motion-safe:duration-700 ltr:bg-linear-to-r rtl:bg-linear-to-l"
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-3 pt-1 text-label">
              <div className="flex items-baseline gap-1.5">
                <span className="font-medium text-muted-foreground">
                  {t('raised')}
                </span>
                <span className="text-body-lg font-bold text-primary dark:text-brand-400">
                  <Money amountToman={goal.raisedAmount} />
                </span>
                <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-micro font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  {percentText}
                </span>
              </div>
              <span className="text-ink-600 dark:text-ink-300">
                {t.rich('target', {
                  amount: () => (
                    <strong className="font-semibold text-foreground">
                      <Money amountToman={goal.targetAmount} />
                    </strong>
                  ),
                })}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end border-t pt-3 text-label">
            <Link
              href={OWN_PAGE_PATH}
              className="group inline-flex items-center gap-1 rounded-sm font-semibold text-link transition-colors outline-none hover:text-brand-700 focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:hover:text-brand-300"
            >
              <span>{t('viewOnPage')}</span>
              <ArrowUpRightIcon
                aria-hidden
                className="size-3.5 transition-transform group-hover:-translate-y-0.5 ltr:group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

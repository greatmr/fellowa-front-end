'use client'

import { ArrowUpRightIcon, SparklesIcon, TargetIcon } from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { useId, useState } from 'react'

import { ErrorState } from '@/components/common/error-state'
import { Money } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { type CreatorGoal, goalProgressPercent } from '@/features/creator-page'
import { useDashboardGoal } from '@/features/dashboard/components/dashboard-goal-provider'
import { GoalIllustration } from '@/features/dashboard/components/goal-illustration'
import { GOAL_IDEAS } from '@/features/dashboard/lib/goal-ideas'
import { OWN_PAGE_PATH } from '@/features/dashboard/lib/public-address'
import { Link } from '@/i18n/navigation'

/** The design's black action buttons (`bg-black` → the inverse tone). */
const DARK_ACTION = 'gap-1.5 text-label font-semibold shadow-xs'

/**
 * The goal card (FQ-38; presentation `DashboardView` :518-767 @ af4966f):
 * header with the status chip and the create/edit action, then the goal
 * shown to visitors, or the empty state with the illustration and the
 * quick-start ideas that prefill the goal dialog. A goal hidden from
 * visitors counts as not set, as the prototype's inactive goal does; the
 * action then edits it. Not shown, by rule or contract: the remaining amount
 * (client-side money arithmetic), the category and the supporter count (no
 * contract, FQ-40), the stream-overlay button (switched off in the
 * prototype; FQ-27). Must sit inside `DashboardGoalProvider`.
 */
export function GoalManagementCard() {
  const t = useTranslations('panel.dashboard.goal')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const { query, visibleGoal, ready, openGoalDialog } = useDashboardGoal()
  const titleId = useId()
  const percent = visibleGoal ? goalProgressPercent(visibleGoal) : 0
  const percentText = format.number(percent / 100, { style: 'percent' })

  let body
  if (query.isPending) {
    body = <Skeleton className="mt-5 h-44 w-full rounded-2xl" />
  } else if (query.isError) {
    body = (
      <ErrorState
        title={t('unavailable')}
        className="mt-5 py-4"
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
    )
  } else if (visibleGoal) {
    body = <ActiveGoal goal={visibleGoal} percentText={percentText} />
  } else {
    body = <EmptyGoal />
  }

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
              {query.isSuccess ? (
                visibleGoal ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-money-100 bg-money-50 px-2.5 py-0.5 text-caption font-semibold text-money-700 dark:border-money-500/20 dark:bg-money-500/15 dark:text-money-300">
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-money-500 motion-safe:animate-pulse"
                    />
                    {t('active', { percent: percentText })}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-100/80 px-2.5 py-0.5 text-caption font-medium text-ink-600 dark:bg-ink-800 dark:text-ink-300">
                    {t('inactive')}
                  </span>
                )
              ) : null}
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
          {visibleGoal ? t('edit') : t('create')}
        </Button>
      </div>
      {body}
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
            <span className="absolute start-1.5 bottom-1.5 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-micro font-bold text-white backdrop-blur-md">
              {t('percentDone', { percent: percentText })}
            </span>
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

/** No goal shown to visitors: illustration, copy, ideas and the action. */
function EmptyGoal() {
  const t = useTranslations('panel.dashboard.goal')
  const { ready, openGoalDialog } = useDashboardGoal()
  const ideasId = useId()

  return (
    <div className="relative mt-5 overflow-hidden rounded-2xl border border-ink-900/10 from-brand-50/50 via-card to-violet-50/30 p-6 shadow-xs sm:p-7 ltr:bg-linear-to-bl rtl:bg-linear-to-br dark:border-white/10 dark:from-brand-900/20 dark:to-violet-900/20">
      <div
        aria-hidden
        className="pointer-events-none absolute -start-12 -top-12 size-48 rounded-full bg-brand-500/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -end-12 -bottom-12 size-48 rounded-full bg-violet-500/10 blur-3xl"
      />

      <div className="relative flex flex-col items-center gap-6 lg:flex-row lg:gap-8">
        <div className="flex w-full shrink-0 items-center justify-center lg:w-auto">
          <div className="relative rounded-2xl border border-ink-900/6 bg-linear-to-b from-white/95 to-white/60 p-3.5 shadow-xs dark:border-white/8 dark:from-white/5 dark:to-transparent">
            <GoalIllustration className="h-auto w-64 sm:w-72 lg:w-80" />
          </div>
        </div>

        <div className="flex-1 text-center lg:text-start">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-brand-200/60 bg-brand-50 px-3 py-1 text-label font-semibold text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/15 dark:text-brand-300">
            <SparklesIcon aria-hidden className="size-3.5" />
            <span>{t('empty.badge')}</span>
          </div>
          <h4 className="text-subtitle leading-snug font-semibold text-foreground sm:text-title-sm">
            {t('empty.title')}
          </h4>
          <p className="mt-1.5 max-w-xl text-label leading-relaxed text-ink-600 dark:text-ink-300">
            {t('empty.body')}
          </p>

          <div className="mt-4 pt-1">
            <span
              id={ideasId}
              className="mb-2 block text-caption font-medium text-muted-foreground"
            >
              {t('empty.ideasLabel')}
            </span>
            <div
              role="group"
              aria-labelledby={ideasId}
              className="flex flex-wrap items-center justify-center gap-2 lg:justify-start"
            >
              {GOAL_IDEAS.map((idea) => {
                const title = t(`ideas.${idea.id}.title`)
                return (
                  <button
                    key={idea.id}
                    type="button"
                    disabled={!ready}
                    onClick={() =>
                      openGoalDialog({
                        title,
                        description: t(`ideas.${idea.id}.description`),
                        image: idea.image,
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-ink-900/10 bg-card px-3 py-1 text-label text-ink-700 shadow-2xs transition-all outline-none hover:scale-102 hover:border-brand-500 hover:bg-brand-50/50 hover:text-brand-600 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 motion-reduce:hover:scale-100 dark:border-white/10 dark:bg-ink-800 dark:text-ink-200 dark:hover:border-brand-400 dark:hover:text-brand-300"
                  >
                    <span aria-hidden>{idea.emoji}</span>
                    <span>{title}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
            <Button
              variant="dark"
              className={`${DARK_ACTION} px-5`}
              disabled={!ready}
              onClick={() => openGoalDialog()}
            >
              <SparklesIcon aria-hidden className="size-4" />
              {t('empty.create')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

'use client'

import { PenLineIcon, TargetIcon } from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { GradientHeart } from '@/components/brand/gradient-heart'
import { Money } from '@/components/common/money'
import { goalProgressPercent } from '@/features/creator-page/schemas/goal'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'

/**
 * The page's goal, as presentation `CreatorGoalCard` @ af4966f draws it
 * (FQ-38): with an image, a framed banner whose scrim carries «active
 * studio goal», the owner's «edit» chip, the category line and «N% done»;
 * then the title (and, without an image, the owner's «edit» link), the
 * description, the progress track with the raised and target amounts, and a
 * footer: «goal reached» once it is, and the line about one-time support.
 * The percent is presentation, not money, and «reached» only compares the
 * two amounts the creator entered. `onEdit` is the owner's.
 * Not shown, by rule or contract: the remaining amount (client-side money
 * arithmetic), the supporter count (no contract, FQ-40); a goal has no
 * category, so the banner shows the design's default line. An image that
 * fails to load drops the banner, as the prototype's `imgError` does.
 */
export function GoalCard({
  goal,
  onEdit,
}: {
  goal: CreatorGoal
  onEdit?: () => void
}) {
  const t = useTranslations('creatorPage.goal')
  const format = useFormatter()
  const percent = goalProgressPercent(goal)
  const reached = goal.raisedAmount >= goal.targetAmount
  const percentText = t('percent', { percent: format.number(percent) })
  // The URL that failed, so a new image gets a fresh try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  const banner =
    goal.imageUrl && goal.imageUrl !== failedUrl ? (
      <div className="relative h-40 w-full overflow-hidden bg-ink-900">
        {/* The bucket host is not in `images.remotePatterns`; served as is. */}
        <Image
          src={goal.imageUrl}
          alt=""
          fill
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(goal.imageUrl)}
          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-black/65 px-2.5 py-1 text-caption font-semibold text-white backdrop-blur-xs">
            <TargetIcon aria-hidden className="size-3.5 text-brand-300" />
            {t('badge')}
          </span>
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              aria-label={t('editLabel')}
              title={t('editLabel')}
              className="inline-flex items-center gap-1 rounded-sm bg-white/95 px-2.5 py-1 text-caption font-semibold text-ink-900 shadow-xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-ring"
            >
              <PenLineIcon aria-hidden className="size-3" />
              {t('edit')}
            </button>
          ) : null}
        </div>
        <div className="absolute inset-x-3 bottom-3 flex items-baseline justify-between gap-2 text-white">
          <span className="truncate text-label font-medium text-white/85">
            {t('defaultCategory')}
          </span>
          <span className="numeric shrink-0 text-body font-extrabold">
            {percentText}
          </span>
        </div>
      </div>
    ) : null

  return (
    <div className="group relative overflow-hidden rounded-md border bg-card shadow-xs transition-shadow hover:shadow-sm">
      {banner}
      <div className="grid gap-3.5 p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h2
              dir="auto"
              className="text-body-lg leading-snug font-bold text-foreground"
            >
              {goal.title}
            </h2>
            {/* Without the banner, the edit control is a link here (:105-114). */}
            {!banner && onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                aria-label={t('editLabel')}
                className="inline-flex shrink-0 items-center gap-1 rounded-sm text-label font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <PenLineIcon aria-hidden className="size-3" />
                {t('edit')}
              </button>
            ) : null}
          </div>
          {goal.description ? (
            <p
              dir="auto"
              className="mt-1.5 text-label leading-relaxed whitespace-pre-line text-muted-foreground"
            >
              {goal.description}
            </p>
          ) : null}
        </div>
        <div className="grid gap-2">
          <div
            role="progressbar"
            aria-label={t('progressLabel')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={percentText}
            className="h-2 w-full overflow-hidden rounded-sm bg-ink-900/8 dark:bg-white/10"
          >
            <div
              className="h-full rounded-sm bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="numeric flex items-center justify-between gap-x-3 text-label font-semibold">
            <span className="text-link">
              <Money amountToman={goal.raisedAmount} />
            </span>
            <span className="text-muted-foreground">
              {t.rich('ofTarget', {
                target: () => <Money amountToman={goal.targetAmount} />,
              })}
            </span>
          </div>
        </div>
        <div className="grid gap-2 border-t pt-3">
          {reached ? (
            <div className="flex items-center justify-end text-caption">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-300">
                <GradientHeart tone="amber" className="size-4" />
                {t('reached')}
              </span>
            </div>
          ) : null}
          <p className="text-caption leading-relaxed text-muted-foreground">
            {reached ? t('reachedLine') : t('supportLine')}
          </p>
        </div>
      </div>
    </div>
  )
}

import { CheckCircle2Icon, EyeOffIcon, TargetIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { goalProgressPercent } from '@/features/creator-page/schemas/goal'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'

import { GoalBanner } from './goal-banner'

/**
 * The page's goal (FQ-38; presentation `CreatorGoalCard` @ af4966f): its
 * image as a banner when it has one (BE-USER-11), title, description and a
 * progress bar from the amounts the creator entered. The percent is
 * presentation, not money; no amount is computed (the prototype's
 * "remaining" is left out for that reason), and "goal reached" only compares
 * the two. `action` is the owner's edit control; `hiddenBadge` marks a goal
 * visitors do not see. Not ported: the overlay on the image, the category,
 * `contributorsCount`, and the footer line tying one-time support to the
 * goal (support cannot be paid yet, and the raised amount is the creator's
 * own figure).
 */
export function GoalCard({
  goal,
  action,
  hiddenBadge = false,
}: {
  goal: CreatorGoal
  action?: ReactNode
  hiddenBadge?: boolean
}) {
  const t = useTranslations('creatorPage.goal')
  const format = useFormatter()
  const percent = goalProgressPercent(goal)
  const reached = goal.raisedAmount >= goal.targetAmount

  return (
    <Card className="group gap-0 overflow-hidden p-0">
      {goal.imageUrl ? (
        <GoalBanner key={goal.imageUrl} src={goal.imageUrl} />
      ) : null}
      <div className="flex flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
            <TargetIcon aria-hidden className="size-3.5 text-primary" />
            {t('badge')}
          </span>
          {action}
        </div>
        {hiddenBadge && !goal.isVisible ? (
          <Badge variant="amber" className="w-fit">
            <EyeOffIcon aria-hidden />
            {t('hidden')}
          </Badge>
        ) : null}
        <div>
          <h2
            dir="auto"
            className="text-body leading-snug font-bold text-foreground"
          >
            {goal.title}
          </h2>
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
            aria-valuetext={t('percent', { percent: format.number(percent) })}
            className="h-2 w-full overflow-hidden rounded-sm bg-muted"
          >
            <div
              className="h-full rounded-sm bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="numeric flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-label font-semibold">
            <span className="text-primary">
              <Money amountToman={goal.raisedAmount} />
            </span>
            <span className="text-muted-foreground">
              {t.rich('ofTarget', {
                target: () => <Money amountToman={goal.targetAmount} />,
              })}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t pt-3 text-caption">
          <span className="font-semibold text-foreground">
            {t('percent', { percent: format.number(percent) })}
          </span>
          {reached ? (
            <span className="inline-flex items-center gap-1 font-semibold text-success-emphasis">
              <CheckCircle2Icon aria-hidden className="size-3.5" />
              {t('reached')}
            </span>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

'use client'

import {
  CheckCircle2,
  Edit3,
  PauseCircle,
  PlayCircle,
  Target,
  XCircle,
} from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { Money, useFormatMoney } from '@/components/common/money'
import { AppDialog } from '@/components/ui/app-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  goalProgressPercent,
  useGoalStatusMutation,
  type CreatorGoal,
  type CreatorGoalStatus,
} from '@/features/creator-page'
import { GOAL_STATUS_BADGE } from '@/features/payouts/lib/goal-status'

/**
 * A goal's report and lifecycle (presentation `PayoutsView.tsx:3071-3264` @
 * `4de7f73`). The buttons are the back-end's transitions (BE-USER-14):
 * active → completed, ended, canceled; paused, ended, canceled → active;
 * completed is final. «X باقیمانده» is the back-end's `remainingToman`.
 */
export function GoalDetailDialog({
  viewerId,
  goal,
  onChange,
  onClose,
  onEdit,
}: {
  viewerId: number
  /** `null` keeps the dialog closed. */
  goal: CreatorGoal | null
  /** The goal as a status step answered it. */
  onChange: (goal: CreatorGoal) => void
  onClose: () => void
  onEdit: (goal: CreatorGoal) => void
}) {
  const t = useTranslations('payouts.goals')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const setStatus = useGoalStatusMutation(viewerId)

  if (!goal) return null

  const percent = goalProgressPercent(goal)
  const percentText = format.number(percent / 100, { style: 'percent' })
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'short' })
  const closedOrPaused =
    goal.status === 'paused' ||
    goal.status === 'ended' ||
    goal.status === 'canceled'

  function change(status: CreatorGoalStatus) {
    if (!goal || setStatus.isPending) return
    setStatus.mutate(
      { id: goal.id, status },
      {
        onSuccess: (saved) => {
          onChange(saved)
          toast.success(
            t('detail.changed', {
              title: saved.title,
              status: t(`status.${saved.status}`),
            })
          )
        },
        onError: (error) => {
          if (error.code === 'USER_GOAL_TRANSITION_NOT_ALLOWED') {
            // The goal changed elsewhere: the list is read again.
            toast.error(t('detail.refused'))
            onClose()
          } else {
            toast.error(t('detail.failed'))
          }
        },
      }
    )
  }

  return (
    <AppDialog
      open
      onClose={onClose}
      closeLabel={tCommon('close')}
      size="md"
      title={t('detail.title')}
      subtitle={t(`statusDescription.${goal.status}`)}
      icon={<Target aria-hidden className="size-4.5" />}
      iconClassName="text-brand-600 dark:text-brand-400"
      bodyClassName="space-y-4"
      footerClassName="justify-between"
      footer={
        <>
          <div className="flex flex-wrap items-center gap-2">
            {goal.status === 'active' ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={setStatus.isPending}
                  onClick={() => change('completed')}
                >
                  <CheckCircle2
                    aria-hidden
                    className="size-3.5 text-money-600"
                  />
                  {t('detail.complete')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={setStatus.isPending}
                  onClick={() => change('ended')}
                >
                  <PauseCircle aria-hidden className="size-3.5" />
                  {t('detail.end')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={setStatus.isPending}
                  onClick={() => change('canceled')}
                  className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <XCircle aria-hidden className="size-3.5" />
                  {t('detail.cancel')}
                </Button>
              </>
            ) : null}
            {closedOrPaused ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={setStatus.isPending}
                onClick={() => change('active')}
              >
                <PlayCircle aria-hidden className="size-3.5 text-brand-600" />
                {t('detail.reactivate')}
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={setStatus.isPending}
              onClick={() => onEdit(goal)}
            >
              <Edit3 aria-hidden className="size-3.5" />
              {t('detail.edit')}
            </Button>
            <Button type="button" variant="dark" size="sm" onClick={onClose}>
              {t('detail.close')}
            </Button>
          </div>
        </>
      }
    >
      <div className="flex items-start gap-3.5 rounded-md border border-ink-900/10 bg-ink-50/60 p-3.5 dark:border-white/10 dark:bg-white/3">
        {goal.imageUrl ? (
          <Image
            src={goal.imageUrl}
            alt={goal.title}
            width={160}
            height={112}
            unoptimized
            className="h-14 w-20 shrink-0 rounded-md border border-ink-900/10 object-cover dark:border-white/10"
          />
        ) : (
          <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-md border border-ink-900/10 bg-white text-muted-foreground dark:border-white/10 dark:bg-ink-800">
            <Target aria-hidden className="size-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 text-body font-bold wrap-break-word text-foreground">
              {goal.title}
            </h3>
            <Badge variant={GOAL_STATUS_BADGE[goal.status]}>
              {t(`status.${goal.status}`)}
            </Badge>
          </div>
          {goal.description ? (
            <p className="mt-1 text-label leading-5 wrap-break-word text-muted-foreground">
              {goal.description}
            </p>
          ) : null}
        </div>
      </div>

      <div className="rounded-md border border-ink-900/8 p-4 dark:border-white/10">
        <div className="numeric-price flex items-center justify-between gap-2 text-body-sm">
          <span className="font-bold text-foreground">
            <Money amountToman={goal.raisedAmount} />
          </span>
          <span className="text-ink-500 dark:text-ink-400">
            {t('detail.target', {
              target: formatMoney(goal.targetAmount),
              percent: percentText,
            })}
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-brand-600 dark:bg-brand-400"
            style={{
              width: `${Math.max(goal.raisedAmount > 0 ? 4 : 0, percent)}%`,
            }}
          />
        </div>
        <p className="numeric-price mt-3 text-end text-label text-ink-500 dark:text-ink-400">
          {goal.remainingToman === 0
            ? t('detail.funded')
            : t('detail.remaining', {
                amount: formatMoney(goal.remainingToman),
              })}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 text-label">
        <div className="rounded-md border border-ink-900/8 p-3 dark:border-white/10">
          <p className="text-caption text-ink-500 dark:text-ink-400">
            {t('detail.createdAt')}
          </p>
          <p className="numeric mt-1 font-semibold text-foreground">
            {day(goal.createdAt)}
          </p>
        </div>
        <div className="rounded-md border border-ink-900/8 p-3 dark:border-white/10">
          <p className="text-caption text-ink-500 dark:text-ink-400">
            {t('detail.endedAt')}
          </p>
          <p className="numeric mt-1 font-semibold text-foreground">
            {goal.endedAt ? day(goal.endedAt) : t('detail.ongoing')}
          </p>
        </div>
      </div>
    </AppDialog>
  )
}

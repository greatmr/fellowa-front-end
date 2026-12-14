'use client'

import { ShieldAlert, Trash2 } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { AppDialog } from '@/components/ui/app-dialog'
import type { Tier } from '@/features/tiers/types/tier'
import { cn } from '@/lib/utils'

type Props = {
  /** The tier while the dialog is open; `null` closes it. */
  tier: Tier | null
  pending: boolean
  failed: boolean
  onConfirm: () => void
  onClose: () => void
}

/**
 * `DELETE /tire/:id` always archives the tier (Q-22, owner 2026-11-19): it
 * leaves every list and current members keep access to the end of their paid
 * period. The shape is the presentation's delete dialog @ 4de7f73 (impact
 * strip, one explanation box); its "migrate members" and "permanent delete"
 * branches are not here (`FQ-47`, PM default amended 2026-12-13; reopening
 * lives in the builder). The counts are the owner-only `seatsTaken` and
 * `postCount` of `GET /tire`.
 */
export function TierDeleteDialog({
  tier,
  pending,
  failed,
  onConfirm,
  onClose,
}: Props) {
  const t = useTranslations('tiers.delete')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const title = tier?.title ?? ''
  const seats = tier?.seatsTaken ?? 0
  const hasMembers = seats > 0
  const postCount = tier?.postCount

  return (
    <AppDialog
      open={tier !== null}
      onClose={() => {
        if (!pending) onClose()
      }}
      closeLabel={tCommon('close')}
      size="md"
      title={
        hasMembers ? t('titleWithMembers', { title }) : t('title', { title })
      }
      icon={
        hasMembers ? (
          <ShieldAlert className="size-4.5" />
        ) : (
          <Trash2 className="size-4.5" />
        )
      }
      iconClassName={
        hasMembers
          ? 'border-transparent bg-amber-50 text-amber-600 dark:border-transparent dark:bg-amber-500/15 dark:text-amber-400'
          : 'border-transparent bg-red-50 text-red-600 dark:border-transparent dark:bg-red-500/15 dark:text-red-400'
      }
      bodyClassName="space-y-4"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onClose}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}
          >
            <Trash2 aria-hidden />
            {pending ? t('deleting') : t('confirm')}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 rounded-md border bg-muted/70 p-3 text-label">
        <div>
          <span className="text-caption text-muted-foreground">
            {t('membersLabel')}
          </span>
          <p
            className={cn(
              'numeric mt-0.5 font-semibold',
              hasMembers
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            )}
          >
            {hasMembers
              ? t('members', { count: format.number(seats) })
              : t('noMembers')}
          </p>
        </div>
        {postCount === undefined ? null : (
          <div>
            <span className="text-caption text-muted-foreground">
              {t('postsLabel')}
            </span>
            <p className="numeric mt-0.5 font-semibold text-foreground">
              {postCount > 0
                ? t('posts', { count: format.number(postCount) })
                : t('noPosts')}
            </p>
          </div>
        )}
      </div>

      <p
        className={cn(
          'rounded-md border p-3.5 text-label leading-6',
          hasMembers
            ? 'border-amber-300/60 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
            : 'border-red-200/80 bg-red-50/70 text-red-900 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-200'
        )}
      >
        {t('body')}
      </p>
      {failed ? (
        <p role="alert" className="text-body-sm text-destructive">
          {t('error')}
        </p>
      ) : null}
    </AppDialog>
  )
}

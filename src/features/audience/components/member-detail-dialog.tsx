'use client'

import { Ban, Unlock, Users } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { AppDialog } from '@/components/ui/app-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useMemberName } from '@/features/audience/components/member-identity'
import { PlanBadge } from '@/features/audience/components/plan-badge'
import { canBlock } from '@/features/audience/lib/can-block'
import type {
  AudienceMember,
  MemberIdentity as Identity,
} from '@/features/audience/types/audience'
import { httpUrlOrNull } from '@/lib/url'

const DAY_MS = 86_400_000

/**
 * «جزئیات مخاطب» (presentation `AudienceView.tsx:2710-2840` @ `cfc9734`),
 * from the row menu or a click on the person, built from the row the list
 * already has (`AudienceItem`). Not built: the VIP star and the email line
 * (no data, FQ-45 (a)), the source half of «منبع و وضعیت دسترسی» (BE-SUBS-10)
 * and «ارسال پیام خصوصی» (no chat screen yet).
 */
export function MemberDetailDialog({
  row,
  blockReason,
  onClose,
  onBlock,
  onUnblock,
}: {
  row: AudienceMember | null
  /**
   * The owner's reason for the block, from the blocked list's first page;
   * `undefined` when it is not among those rows.
   */
  blockReason: string | null | undefined
  onClose: () => void
  onBlock: (member: Identity) => void
  onUnblock: (member: Identity) => void
}) {
  const tCommon = useTranslations('common')
  const t = useTranslations('audience.detail')

  return (
    <AppDialog
      open={row !== null}
      onClose={onClose}
      closeLabel={tCommon('close')}
      size="md"
      title={t('title')}
      icon={<Users className="size-4" />}
      bodyClassName="space-y-4"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {tCommon('close')}
          </Button>
          {row && row.blocked ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onClose()
                onUnblock(row.member)
              }}
              className="text-money-700 dark:text-money-300"
            >
              <Unlock className="size-3.5" aria-hidden />
              {t('unblock')}
            </Button>
          ) : null}
          {row && canBlock(row) ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onClose()
                onBlock(row.member)
              }}
              className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <Ban className="size-3.5" aria-hidden />
              {t('block')}
            </Button>
          ) : null}
        </>
      }
    >
      {row ? <DetailBody row={row} blockReason={blockReason} /> : null}
    </AppDialog>
  )
}

/** Mounted per open, so `now` is read once when the dialog opens. */
function DetailBody({
  row,
  blockReason,
}: {
  row: AudienceMember
  blockReason: string | null | undefined
}) {
  const t = useTranslations('audience.detail')
  const tAudience = useTranslations('audience')
  const format = useFormatter()
  const memberName = useMemberName()
  const [now] = useState(() => Date.now())
  const { member } = row
  const name = memberName(member)
  const avatar = httpUrlOrNull(member.avatar)

  // Date arithmetic only: whole days until the period the person paid for
  // ends. No end, or one already past, has nothing to count.
  const endsAt = row.endsAt ? new Date(row.endsAt).getTime() : null
  const daysLeft =
    endsAt !== null && endsAt > now ? Math.ceil((endsAt - now) / DAY_MS) : null

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-md border bg-ink-50/60 p-3.5 dark:bg-white/[0.03]">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-12 rounded-md border">
            {avatar ? (
              <AvatarImage
                src={avatar}
                alt=""
                className="rounded-md object-cover"
              />
            ) : null}
            <AvatarFallback className="rounded-md text-body font-bold">
              {name.replace(/^@/, '').slice(0, 1)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="text-body-lg font-bold text-foreground">
                <bdi>{name}</bdi>
              </h4>
              {row.blocked ? (
                <Badge variant="red">{tAudience('status.blocked')}</Badge>
              ) : null}
            </div>
            {member.displayName && member.alias ? (
              <p
                className="mt-0.5 truncate font-mono text-label text-ink-500"
                dir="ltr"
              >
                @{member.alias}
              </p>
            ) : null}
          </div>
        </div>
        <div className="shrink-0">
          <PlanBadge row={row} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-label">
        <Tile label={t('pledge')}>
          {row.priceToman !== null && row.priceToman > 0 ? (
            <>
              <Money amountToman={row.priceToman} /> {tAudience('perMonth')}
            </>
          ) : (
            '—'
          )}
        </Tile>
        <Tile label={t('ltv')}>
          <Money amountToman={row.ltvToman} />
        </Tile>
        <Tile label={t('joined')}>
          {format.dateTime(new Date(row.joinedAt), { dateStyle: 'short' })}
        </Tile>
        <Tile label={t('access')}>
          {daysLeft !== null ? t('daysLeft', { count: daysLeft }) : '—'}
        </Tile>
      </div>

      {row.blocked ? (
        <div className="rounded-md border border-red-500/20 bg-red-50/70 p-3 text-label text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <p className="font-semibold">{t('blockedNow')}</p>
          <p className="mt-0.5">
            {t('reason', { reason: blockReason || t('reasonFallback') })}
          </p>
        </div>
      ) : null}
    </>
  )
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-caption text-muted-foreground">{label}</p>
      <p className="numeric-price mt-1 font-bold text-foreground">{children}</p>
    </div>
  )
}

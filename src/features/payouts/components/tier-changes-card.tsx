'use client'

import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { MemberIdentity, useTierChangesQuery } from '@/features/audience'
import { ReportsError } from '@/features/payouts/components/report-states'
import { cn } from '@/lib/utils'

/**
 * «ارتقا و کاهش سطح» (presentation `PayoutsView.tsx:1328-1401` @ `4de7f73`):
 * the newest applied changes and the net count, both from the back-end.
 */
export function TierChangesCard({ viewerId }: { viewerId: number }) {
  const t = useTranslations('payouts.tierChanges')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const now = useNow()
  const query = useTierChangesQuery(viewerId)
  const net = query.data?.summary.net

  let body: ReactNode
  if (query.isPending) {
    body = (
      <div
        className="mt-4 space-y-2.5"
        role="status"
        aria-label={tCommon('loading')}
      >
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    )
  } else if (!query.data) {
    body = (
      <ReportsError
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    )
  } else if (query.data.items.length === 0) {
    body = (
      <p className="py-10 text-center text-label text-muted-foreground">
        {t('empty')}
      </p>
    )
  } else {
    body = (
      <ul className="mt-4 space-y-2.5">
        {query.data.items.map((change) => {
          const upgrade = change.kind === 'upgrade'
          const Arrow = upgrade ? ArrowUpRight : ArrowDownRight
          return (
            <li
              key={`${change.member.id}-${change.at}`}
              className="flex items-center justify-between gap-3 rounded-md border bg-ink-50/40 px-3.5 py-2.5 dark:bg-white/2"
            >
              <div className="min-w-0">
                <MemberIdentity
                  member={change.member}
                  nameClassName="text-body-sm"
                  secondary={
                    <p className="text-caption text-muted-foreground">
                      {t('change', {
                        from: change.fromTier.title,
                        to: change.toTier.title,
                        date: format.relativeTime(new Date(change.at), now),
                      })}
                    </p>
                  }
                />
              </div>
              <span
                className={cn(
                  'numeric-price inline-flex shrink-0 items-center gap-1 text-label font-semibold',
                  upgrade
                    ? 'text-money-700 dark:text-money-400'
                    : 'text-amber-700 dark:text-amber-400'
                )}
              >
                <Arrow className="size-3.5" aria-hidden />
                <span className="sr-only">{t(change.kind)}</span>
                {change.deltaToman === null ? null : (
                  <span>
                    <Money amountToman={change.deltaToman} signed />
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <Card className="gap-0 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-body-lg font-bold text-foreground">
            {t('title')}
          </h3>
          <p className="mt-1 text-label text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>
        {net === undefined ? null : (
          <Badge variant={net > 0 ? 'money' : net < 0 ? 'amber' : 'neutral'}>
            {t.rich('net', {
              value: () => (
                <bdi dir="ltr" className="numeric">
                  {format.number(net, { signDisplay: 'exceptZero' })}
                </bdi>
              ),
            })}
          </Badge>
        )}
      </div>
      {body}
    </Card>
  )
}

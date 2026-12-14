'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAudienceTiersQuery } from '@/features/audience'
import { ReportsError } from '@/features/payouts/components/report-states'
import { Link } from '@/i18n/navigation'

/**
 * «توزیع اشتراک‌ها بر اساس پلن» (presentation `PayoutsView.tsx:1403-1463` @
 * `4de7f73`) from `GET /subscription/audience/tiers`. The last line counts
 * followers with no membership: the design's tips and single-post buyers do
 * not exist.
 */
export function TierDistributionCard({ viewerId }: { viewerId: number }) {
  const t = useTranslations('payouts.tiers')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const query = useAudienceTiersQuery(viewerId)

  let body: ReactNode
  if (query.isPending) {
    body = (
      <div
        className="mt-4 space-y-3"
        role="status"
        aria-label={tCommon('loading')}
      >
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
      </div>
    )
  } else if (!query.data) {
    body = (
      <ReportsError
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    )
  } else {
    const { items, noTierCount, totalCount } = query.data
    body = (
      <div className="mt-4 space-y-3">
        <ul className="space-y-3">
          {items.map((row) => {
            // A display rounding of the back-end's percentage.
            const share =
              row.sharePercent === null ? null : Number(row.sharePercent)
            return (
              <li key={row.tier.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-label">
                  <div className="flex min-w-0 items-center gap-2">
                    <bdi className="truncate font-semibold text-foreground">
                      {row.tier.title}
                    </bdi>
                    <span className="numeric-price shrink-0 text-caption text-muted-foreground">
                      {t('price', {
                        amount: formatMoney(row.tier.priceToman),
                      })}
                    </span>
                  </div>
                  <div className="numeric flex shrink-0 items-center gap-2.5">
                    <span className="text-ink-600 dark:text-ink-300">
                      {t('people', { count: row.activeCount })}
                    </span>
                    <span className="min-w-8 text-end font-bold text-foreground">
                      {share === null
                        ? '—'
                        : t('percent', {
                            value: format.number(share, {
                              maximumFractionDigits: 0,
                            }),
                          })}
                    </span>
                  </div>
                </div>
                <div
                  aria-hidden
                  className="h-2 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-white/10"
                >
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all duration-300 dark:bg-brand-400"
                    style={{
                      width: `${Math.max(row.activeCount > 0 ? 6 : 0, share ?? 0)}%`,
                    }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center justify-between gap-2 border-t pt-3 text-label">
          <span className="text-muted-foreground">{t('noTier')}</span>
          <span className="numeric shrink-0 font-semibold text-foreground">
            {t('noTierValue', { count: noTierCount, total: totalCount })}
          </span>
        </div>
      </div>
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
        <Button asChild variant="outline" size="sm">
          <Link href="/audience">{t('manage')}</Link>
        </Button>
      </div>
      {body}
    </Card>
  )
}

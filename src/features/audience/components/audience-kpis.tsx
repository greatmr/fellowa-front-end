'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Card } from '@/components/ui/card'
import type { AudienceSummary } from '@/features/audience/types/audience'
import { cn } from '@/lib/utils'

/**
 * The page's four subscriber figures (presentation `PayoutsView.tsx:1115-1165`
 * @ `4de7f73`), every one summed by `GET /subscription/audience/summary`.
 * Shown on Reports, and on the audience page until FE-AUD-03.
 */
export function AudienceKpis({
  summary,
  className,
}: {
  summary: AudienceSummary
  className?: string
}) {
  const t = useTranslations('audience.kpi')
  const format = useFormatter()
  const rate = summary.churn.ratePercent

  return (
    <div className={cn('grid grid-cols-2 gap-3.5 lg:grid-cols-4', className)}>
      <Kpi
        label={t('paying')}
        value={t('people', { count: summary.payingCount })}
        sub={t('payingSub')}
      />
      <Kpi
        label={t('ltv')}
        value={<Money amountToman={summary.totalLtvToman} />}
        sub={t('ltvSub')}
      />
      <Kpi
        label={t('churn')}
        value={
          rate === null
            ? '—'
            : t('churnValue', {
                rate: format.number(Number(rate), {
                  maximumFractionDigits: 2,
                }),
              })
        }
        sub={t('churnSub', {
          lapsed: summary.churn.lapsed,
          base: summary.churn.base,
        })}
      />
      <Kpi
        label={t('average')}
        value={
          summary.averageLtvToman === null ? (
            '—'
          ) : (
            <Money amountToman={summary.averageLtvToman} />
          )
        }
        sub={t('averageSub')}
      />
    </div>
  )
}

function Kpi({
  label,
  value,
  sub,
}: {
  label: string
  value: ReactNode
  sub: string
}) {
  return (
    <Card className="gap-0 p-4">
      <p className="text-label text-muted-foreground">{label}</p>
      <p className="numeric-price mt-1.5 text-title-sm font-bold text-foreground">
        {value}
      </p>
      <p className="mt-0.5 text-label text-muted-foreground">{sub}</p>
    </Card>
  )
}

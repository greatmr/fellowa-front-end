import { ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Money } from '@/components/common/money'
import { Card } from '@/components/ui/card'

/**
 * The settlement rules card (presentation `renderSettlementGuideCard`,
 * `SupporterPaymentsView.tsx:400-441` @ `4de7f73`). The minimum and the hold
 * period are read from `GET /payouts/withdrawals/status`; `null` while the
 * server has none (O-8 unset, BE-PAY-14). The prototype's other rows are values no source holds: a 24-hour payout
 * time (settlement is manual, Q-03), an automatic Shahkar inquiry (none
 * exists, FQ-44 (b)) and a 6 % fee (the O-1 rate is unset, FQ-43).
 */
export function SettlementGuideCard({
  minimumPayoutToman,
  holdDays,
}: {
  minimumPayoutToman: number | null
  holdDays: number | null
}) {
  const t = useTranslations('payouts.guide')

  return (
    <Card className="gap-4 p-5">
      <div className="flex items-center gap-2.5">
        <div
          className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/80 text-ink-700 dark:text-ink-200"
          aria-hidden
        >
          <ShieldCheck className="size-4.5" strokeWidth={1.7} />
        </div>
        <div>
          <h3 className="text-body font-semibold text-foreground">
            {t('title')}
          </h3>
          <p className="text-caption text-muted-foreground">{t('subtitle')}</p>
        </div>
      </div>

      <dl className="divide-y rounded-md border text-label">
        <div className="flex items-center justify-between gap-3 px-3.5 py-3">
          <dt className="text-muted-foreground">{t('minimum')}</dt>
          <dd className="numeric-price font-semibold text-foreground">
            {minimumPayoutToman === null ? (
              '—'
            ) : (
              <Money amountToman={minimumPayoutToman} />
            )}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 px-3.5 py-3">
          <dt className="text-muted-foreground">{t('holdDays')}</dt>
          <dd className="numeric font-semibold text-foreground">
            {holdDays === null ? '—' : t('holdDaysValue', { days: holdDays })}
          </dd>
        </div>
      </dl>

      <p className="text-caption leading-5 text-muted-foreground">
        {t('footer')}
      </p>
    </Card>
  )
}

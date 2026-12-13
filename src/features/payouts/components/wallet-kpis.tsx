import { Clock } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { WalletIcon } from '@/components/icons/app-icons'
import { KpiCard } from '@/features/payouts/components/kpi-card'
import type { WithdrawalStatus } from '@/features/payouts/types/payouts'

/**
 * The withdrawable balance and the open payout (presentation
 * `SupporterPaymentsView.tsx:779-808` @ `4de7f73`), both from the withdrawal
 * status, so the header button and these cards read one answer. The design's
 * other two cards need server totals (FE-PAYOUT-03, BE-PAY-13).
 */
export function WalletKpis({ status }: { status: WithdrawalStatus }) {
  const t = useTranslations('payouts.kpi')

  return (
    <div className="grid grid-cols-2 gap-3.5">
      <KpiCard
        label={t('available')}
        icon={<WalletIcon className="size-3.5" />}
        iconClassName="bg-brand-600/10 text-brand-600 dark:bg-brand-400/15 dark:text-brand-300"
        amountToman={status.balance}
        className="border-brand-600/35 bg-brand-50/25 dark:border-brand-400/35 dark:bg-brand-500/5"
        labelClassName="font-medium text-brand-700 dark:text-brand-300"
        valueClassName="text-brand-700 dark:text-brand-200"
        unitClassName="text-brand-600/75 dark:text-brand-300/75"
      />
      <KpiCard
        label={t('pending')}
        icon={<Clock className="size-3.5" />}
        iconClassName="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
        amountToman={status.openPayout?.amountToman ?? 0}
        valueClassName="text-amber-700 dark:text-amber-300"
        unitClassName="text-ink-500"
      />
    </div>
  )
}

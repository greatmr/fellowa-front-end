import { Clock, CreditCard, ReceiptText } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { WalletIcon } from '@/components/icons/app-icons'
import type { PaymentSummary } from '@/features/memberships'
import {
  KpiCard,
  NEUTRAL_KPI_ICON,
} from '@/features/payouts/components/kpi-card'
import type { WithdrawalStatus } from '@/features/payouts/types/payouts'

/**
 * The payments page's four totals (presentation
 * `SupporterPaymentsView.tsx:779-836` @ `4de7f73`): the withdrawable balance,
 * the open payout and the settled total from the withdrawal status, so the
 * header button and these cards read one answer, and the account's own paid
 * payments from their summary. Every figure is the back-end's. With no status
 * (payouts not configured) only the last card has a figure to show.
 */
export function WalletKpis({
  status,
  payments,
}: {
  status: WithdrawalStatus | null
  payments: PaymentSummary
}) {
  const t = useTranslations('payouts.kpi')

  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      {status ? (
        <>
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
          <KpiCard
            label={t('paidOut')}
            icon={<CreditCard className="size-3.5" />}
            iconClassName="bg-money-50 text-money-700 dark:bg-money-500/15 dark:text-money-300"
            amountToman={status.paidOutTotalToman}
            unitClassName="text-ink-500"
          />
        </>
      ) : null}
      <KpiCard
        label={t('myPayments')}
        icon={<ReceiptText className="size-3.5" />}
        iconClassName={NEUTRAL_KPI_ICON}
        amountToman={payments.paidTotalToman}
        unitClassName="text-ink-500"
        note={t('paymentCount', { count: payments.paidCount })}
      />
    </div>
  )
}

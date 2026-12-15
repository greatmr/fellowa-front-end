import type { useTranslations } from 'next-intl'

import type { useFormatMoney } from '@/components/common/money'
import type {
  PayoutRefusal,
  WithdrawalStatus,
} from '@/features/payouts/types/payouts'

type Translate = ReturnType<typeof useTranslations<'payouts'>>
type FormatMoney = ReturnType<typeof useFormatMoney>

/** The toast the prototype raises for a refused request. */
export function refusalMessage(
  refusal: PayoutRefusal,
  minimumPayoutToman: number | null,
  t: Translate,
  formatMoney: FormatMoney
): string {
  switch (refusal) {
    case 'PAYOUTS_PAGE_REQUIRED':
      return t('pageRequired')
    case 'INTEGRATION_NOT_CONFIGURED':
      return t('request.unavailable')
    case 'PAYOUTS_OPEN_PAYOUT':
      return t('request.open')
    case 'PAYOUTS_METHOD_REQUIRED':
      return t('request.methodRequired')
    case 'PAYOUTS_BELOW_MINIMUM':
      return minimumPayoutToman === null
        ? t('request.failed')
        : t('request.belowMinimum', {
            amount: formatMoney(minimumPayoutToman),
          })
  }
}

/**
 * The gate card's line (`SupporterPaymentsView.tsx` `gateNote`): the reason
 * the back-end gave, or the withdrawable balance when it gave none.
 */
export function gateNote(
  status: WithdrawalStatus,
  t: Translate,
  formatMoney: FormatMoney
): string {
  switch (status.refusal) {
    case 'PAYOUTS_PAGE_REQUIRED':
      return t('pageRequired')
    case 'INTEGRATION_NOT_CONFIGURED':
      return t('request.unavailable')
    case 'PAYOUTS_OPEN_PAYOUT':
      return t('gate.noteOpen')
    case 'PAYOUTS_METHOD_REQUIRED':
      return t('gate.noteMethod')
    case 'PAYOUTS_BELOW_MINIMUM':
      return status.minimumPayoutToman === null
        ? t('request.unavailable')
        : t('gate.noteMinimum', {
            amount: formatMoney(status.minimumPayoutToman),
          })
    case null:
      return status.balance === null
        ? t('request.unavailable')
        : t('gate.noteBalance', { amount: formatMoney(status.balance) })
  }
}

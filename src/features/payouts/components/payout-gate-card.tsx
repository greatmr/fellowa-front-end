'use client'

import { useTranslations } from 'next-intl'

import { useFormatMoney } from '@/components/common/money'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { gateNote } from '@/features/payouts/lib/payout-gate'
import type {
  PaymentMethod,
  WithdrawalStatus,
} from '@/features/payouts/types/payouts'

/**
 * The request gate (`SupporterPaymentsView.tsx:839-875` @ `4de7f73`), from the
 * status alone. The IBAN badge: «شبا تاییدشده» only with `verifiedAt` (set by
 * back-office); a saved, unverified IBAN — enough to request (Q-75) — reads
 * «شبا ثبت‌شده»; none reads the design's «نیازمند تایید شبا». The design's
 * «تایید شماره شبا» button is dropped (owner, FQ-44 (b), Q-75).
 */
export function PayoutGateCard({
  status,
  method,
  requesting,
  onRequest,
}: {
  status: WithdrawalStatus
  method: PaymentMethod | null
  requesting: boolean
  onRequest: () => void
}) {
  const t = useTranslations('payouts')
  const formatMoney = useFormatMoney()
  const verified = method?.verifiedAt != null

  return (
    <Card className="flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-body font-semibold text-foreground">
            {t('gate.title')}
          </p>
          {!status.hasPayoutMethod ? (
            <Badge variant="amber">{t('gate.ibanRequired')}</Badge>
          ) : verified ? (
            <Badge variant="money">{t('gate.ibanVerified')}</Badge>
          ) : (
            <Badge variant="neutral">{t('gate.ibanSaved')}</Badge>
          )}
          <Badge variant="neutral">
            {t('gate.minimum', {
              amount:
                status.minimumPayoutToman === null
                  ? '—'
                  : formatMoney(status.minimumPayoutToman),
            })}
          </Badge>
        </div>
        <p className="text-label leading-5 text-muted-foreground">
          {gateNote(status, t, formatMoney)}
        </p>
      </div>

      {status.refusal === null && status.balance !== null ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={requesting}
            onClick={onRequest}
          >
            {t('gate.withdraw', { amount: formatMoney(status.balance) })}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

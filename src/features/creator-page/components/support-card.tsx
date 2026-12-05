'use client'

import { HeartIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useId, useState } from 'react'

import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toLatinDigits } from '@/lib/digits'
import { cn } from '@/lib/utils'

/** The design's preset amounts, in Toman (presentation `tipAmounts` + 300,000). */
const PRESETS = [30_000, 50_000, 150_000, 300_000] as const

/** Bounds what the field keeps so the figure stays an exact integer. */
const MAX_DIGITS = 12

/** What was typed, as Latin digits only, without leading zeros. */
function digitsOf(value: string): string {
  return toLatinDigits(value)
    .replace(/\D/g, '')
    .replace(/^0+/, '')
    .slice(0, MAX_DIGITS)
}

/**
 * The one-time support card «حمایت آزاد» (FQ-39; presentation
 * `CreatorProfileView` @ af4966f :1915-2120), for visitors only: the page
 * renders it for no owner. An amount field (digits only, Toman) shown as it
 * is typed through the money helper, and preset chips. Charging is deferred:
 * the pay button stays disabled with "coming soon", and the amount is sent
 * nowhere and never computed with, only formatted for display. Not ported:
 * the goal subtitle (goals are FE-PAGE-05), the tier hint, the guest name,
 * phone and message fields, the secure-gateway line (there is no gateway
 * yet) and the sticky footer.
 */
export function SupportCard({ name }: { name: string }) {
  const t = useTranslations('creatorPage.supportCard')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const ids = useId()
  const [digits, setDigits] = useState('')
  const amount = digits === '' ? null : Number(digits)

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex items-center gap-2.5 border-b px-5 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs">
          <HeartIcon aria-hidden className="size-4 fill-current" />
        </span>
        <div className="min-w-0">
          <h2 className="text-body font-bold text-foreground">{t('title')}</h2>
          <p className="text-caption text-muted-foreground">{t('subtitle')}</p>
        </div>
      </div>

      <div className="grid gap-2.5 px-5 py-4">
        <label
          htmlFor={`${ids}-amount`}
          className="text-label font-semibold text-foreground"
        >
          {t('amountLabel', { name })}
        </label>
        <div className="relative">
          <Input
            id={`${ids}-amount`}
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            value={amount === null ? '' : format.number(amount)}
            placeholder={t('placeholder', {
              example: format.number(PRESETS[2]),
            })}
            aria-describedby={`${ids}-amount-text`}
            className="numeric pe-16 text-start font-bold"
            onChange={(event) => setDigits(digitsOf(event.target.value))}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-label font-medium text-muted-foreground"
          >
            {t('unit')}
          </span>
        </div>
        <p
          id={`${ids}-amount-text`}
          aria-live="polite"
          className="min-h-5 text-caption font-medium text-primary"
        >
          {amount === null ? null : formatMoney(amount)}
        </p>
        <div
          role="group"
          aria-label={t('presets')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {PRESETS.map((preset) => {
            const selected = amount === preset
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={selected}
                aria-label={formatMoney(preset)}
                onClick={() => setDigits(String(preset))}
                className={cn(
                  'numeric btn-tactile rounded-sm border px-2.5 py-1 text-caption font-semibold',
                  selected
                    ? 'border-inverse bg-inverse text-inverse-foreground'
                    : 'border-input bg-card text-foreground hover:bg-accent'
                )}
              >
                {format.number(preset)}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-2 border-t px-5 py-3.5">
        <Button
          type="button"
          className="w-full"
          disabled
          aria-describedby={`${ids}-soon`}
        >
          <HeartIcon aria-hidden className="fill-current" />
          {t('pay')}
        </Button>
        <p
          id={`${ids}-soon`}
          className="text-center text-caption text-muted-foreground"
        >
          {t('comingSoon')}
        </p>
      </div>
    </Card>
  )
}

'use client'

import { HeartIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useId, useState } from 'react'

import { useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
import { goalProgressPercent } from '@/features/creator-page/schemas/goal'
import type { CreatorGoal } from '@/features/creator-page/types/creator-page'
import { digitsOnly } from '@/lib/digits'
import { cn } from '@/lib/utils'

/** The design's preset amounts, in Toman (presentation `tipAmounts` + 300,000). */
const PRESETS = [30_000, 50_000, 150_000, 300_000] as const

/** Bounds what the field keeps so the figure stays an exact integer. */
const MAX_DIGITS = 12

/** From this amount the pay button names it (the prototype's minimum, :423). */
const NAMED_FROM = 5_000

/**
 * The one-time support card «حمایت آزاد» (FQ-39; presentation
 * `CreatorProfileView` :1914-2119 @ af4966f), for visitors only: the page
 * renders it for no owner. Sticky beside the content from `lg` (`inShell`:
 * below the studio shell's header as well). The header names the page's
 * visible goal while it is not reached (`goal`), the amount field (digits
 * only, Toman) shows the amount through the one money helper (the prototype
 * spells it in words), and the preset chips fill it. The pay button names
 * the amount from 5,000 Toman. Charging is deferred: the button stays
 * disabled with "coming soon" (FQ-39), and the amount is sent nowhere and
 * never computed with, only formatted for display. Not ported, no contract
 * (FQ-40): the tier hint, the name, phone and message fields, the guest
 * wording; nor the secure-gateway line (there is no gateway yet, FE-PAY-01).
 */
export function SupportCard({
  name,
  goal = null,
  inShell = false,
}: {
  name: string
  goal?: CreatorGoal | null
  inShell?: boolean
}) {
  const t = useTranslations('creatorPage.supportCard')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const ids = useId()
  const [digits, setDigits] = useState('')
  const amount = digits === '' ? null : Number(digits)
  // The goal this support goes to, while it is visible and not reached.
  const openGoal =
    goal !== null && goal.isVisible && goal.raisedAmount < goal.targetAmount
      ? goal
      : null

  return (
    <div className={cn('lg:sticky', inShell ? 'lg:top-32' : 'lg:top-18')}>
      <Card className="gap-0 overflow-hidden border-ink-900/14 p-0 shadow-sm dark:border-white/14">
        <div className="flex shrink-0 items-center gap-2.5 border-b px-5 py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs">
            <HeartIcon aria-hidden className="size-4 fill-current" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-body-lg font-bold text-foreground">
              {t('title')}
            </h2>
            {openGoal ? (
              <p
                className="numeric-price mt-0.5 truncate text-caption font-medium text-brand-700 dark:text-brand-300"
                title={t('goalTitle', { title: openGoal.title })}
              >
                {t('goalSubtitle', {
                  title: openGoal.title,
                  percent: format.number(goalProgressPercent(openGoal)),
                })}
              </p>
            ) : (
              <p className="text-caption text-muted-foreground">
                {t('subtitle')}
              </p>
            )}
          </div>
        </div>

        <div className="px-5 py-4">
          <label
            htmlFor={`${ids}-amount`}
            className="mb-1.5 block text-label font-semibold text-foreground"
          >
            {t('amountLabel', { name })}
          </label>
          <InputGroup>
            <InputGroupInput
              id={`${ids}-amount`}
              inputMode="numeric"
              autoComplete="off"
              value={amount === null ? '' : format.number(amount)}
              placeholder={t('placeholder', {
                example: format.number(PRESETS[2]),
              })}
              aria-describedby={`${ids}-amount-text`}
              className="numeric-price text-body font-bold md:text-body"
              onChange={(event) =>
                setDigits(digitsOnly(event.target.value, MAX_DIGITS))
              }
            />
            <InputGroupAddon
              align="inline-end"
              aria-hidden
              className="text-label font-medium text-muted-foreground"
            >
              {t('unit')}
            </InputGroupAddon>
          </InputGroup>
          <p
            id={`${ids}-amount-text`}
            aria-live="polite"
            className="mt-1.5 text-caption font-medium text-brand-700 empty:hidden dark:text-brand-300"
          >
            {amount === null ? null : formatMoney(amount)}
          </p>
          <div
            role="group"
            aria-label={t('presets')}
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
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
                    'numeric-price btn-tactile rounded-sm border px-2.5 py-1 text-caption font-semibold',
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

        <div className="grid shrink-0 gap-2.5 border-t bg-card px-5 py-3.5">
          <Button
            type="button"
            className="w-full py-2.5 text-body-sm"
            disabled
            aria-describedby={`${ids}-soon`}
          >
            <HeartIcon aria-hidden className="fill-current" />
            <span className="numeric-price">
              {amount !== null && amount >= NAMED_FROM
                ? t('payAmount', { amount: formatMoney(amount) })
                : t('pay')}
            </span>
          </Button>
          <p
            id={`${ids}-soon`}
            className="text-center text-caption text-muted-foreground"
          >
            {t('comingSoon')}
          </p>
        </div>
      </Card>
    </div>
  )
}

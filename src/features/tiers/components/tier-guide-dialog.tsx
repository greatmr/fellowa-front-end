'use client'

import { useState, type ReactNode } from 'react'
import { XIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Money, useFormatMoney } from '@/components/common/money'
import { PlansIcon, TickIcon, WalletIcon } from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { AppDialog } from '@/components/ui/app-dialog'
import { DialogClose } from '@/components/ui/dialog'
import { TIER_PRICE_SHORTCUTS } from '@/features/tiers/schemas/tier'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  /** The creator already has a plan: the last step reads "got it". */
  hasTiers: boolean
  onFinish: () => void
  onClose: () => void
}

const STEPS = 2
/** The one amount the guide and its drawing mention (design: 200,000). */
const GUIDE_PRICE_TOMAN = TIER_PRICE_SHORTCUTS[2]
const PERKS = [
  'content',
  'behindScenes',
  'chat',
  'polls',
  'earlyAccess',
] as const
const BARS = ['w-20', 'w-24', 'w-16', 'w-24', 'w-20'] as const

/**
 * The two-step informational guide (`TiersView` guide modal @ 4de7f73):
 * what to offer, then how many tiers and at what price. It saves and prefills
 * nothing; finishing only opens the builder when there is no tier yet. Mount
 * with a `key` per opening so it starts at step 1.
 */
export function TierGuideDialog({ open, hasTiers, onFinish, onClose }: Props) {
  const t = useTranslations('tiers.guide')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const [step, setStep] = useState<1 | 2>(1)

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      closeLabel={t('close')}
      ariaLabel={t('ariaLabel')}
      size="2xl"
      bodyClassName="px-6 py-5 sm:px-8 sm:py-7"
      footerClassName="justify-between px-6 py-4 sm:px-8"
      customHeader={
        <div className="flex shrink-0 items-center justify-between border-b px-6 py-4">
          <span className="text-label font-semibold text-muted-foreground">
            {t('step', {
              step: format.number(step),
              total: format.number(STEPS),
            })}
          </span>
          <DialogClose
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={t('close')}
          >
            <XIcon aria-hidden className="size-4" />
          </DialogClose>
        </div>
      }
      footer={
        <>
          <div>
            {step === 2 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
              >
                {t('previous')}
              </Button>
            ) : null}
          </div>
          {step === 1 ? (
            <Button
              type="button"
              variant="inverse"
              className="px-6"
              onClick={() => setStep(2)}
            >
              {t('next')}
            </Button>
          ) : (
            <Button
              type="button"
              variant="inverse"
              className="px-6"
              onClick={onFinish}
            >
              {hasTiers ? t('understood') : t('start')}
            </Button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-title-md font-bold tracking-tight text-foreground sm:text-title">
                  {t('offerTitle')}
                </h3>
                <p className="mt-2.5 text-body-sm leading-relaxed text-muted-foreground">
                  {t('offerBody')}
                </p>
              </div>
              <div>
                <h4 className="text-body font-bold text-foreground">
                  {t('perksTitle')}
                </h4>
                <ul className="mt-3 list-disc space-y-2.5 ps-4 text-body-sm leading-6 text-foreground marker:text-ink-400">
                  {PERKS.map((perk) => (
                    <li key={perk}>
                      <strong className="font-semibold">
                        {t(`perks.${perk}.title`)}
                      </strong>{' '}
                      {t(`perks.${perk}.body`)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="text-title-md font-bold tracking-tight text-foreground sm:text-title">
                  {t('tiersTitle')}
                </h3>
                <p className="mt-2.5 text-body-sm leading-relaxed text-muted-foreground">
                  {t('tiersBody')}
                </p>
              </div>
              <div className="space-y-5 pt-1">
                <Tip
                  icon={<PlansIcon className="size-[1.125rem]" />}
                  title={t('howManyTitle')}
                  body={t('howManyBody')}
                />
                <Tip
                  icon={<WalletIcon className="size-[1.125rem]" />}
                  title={t('whatPriceTitle')}
                  body={t('whatPriceBody', {
                    price: formatMoney(GUIDE_PRICE_TOMAN),
                  })}
                />
              </div>
            </div>
          )}
        </div>

        <Illustration />
      </div>
    </AppDialog>
  )
}

function Tip({
  icon,
  title,
  body,
}: {
  icon: ReactNode
  title: string
  body: string
}) {
  return (
    <div className="flex items-start gap-3.5">
      <span
        aria-hidden
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-ink-900/8 bg-ink-50 text-ink-800 dark:border-white/10 dark:bg-white/6 dark:text-ink-100"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="text-body font-bold text-foreground">{title}</h4>
        <p className="mt-1 text-body-sm leading-relaxed text-muted-foreground">
          {body}
        </p>
      </div>
    </div>
  )
}

/** The layered sample-card drawing; decorative. */
function Illustration() {
  const t = useTranslations('tiers')

  return (
    <div
      aria-hidden
      className="pointer-events-none flex justify-center select-none lg:col-span-4"
    >
      <div className="relative flex w-full max-w-58 items-center py-1">
        <div className="ms-auto w-38.5 rounded-base border border-ink-900/10 bg-card p-3 shadow-xs dark:border-white/10">
          <div className="space-y-2 pt-7">
            <div className="h-1.5 w-16 rounded-full bg-ink-200 dark:bg-ink-600" />
            <div className="h-1.5 w-20 rounded-full bg-ink-100 dark:bg-ink-700" />
            <div className="h-1.5 w-14 rounded-full bg-ink-100 dark:bg-ink-700" />
          </div>
          <div className="mt-4 h-6.5 w-full rounded-[0.4375rem] bg-ink-900 dark:bg-white" />
        </div>
        <div className="absolute start-0 z-10 w-42 rounded-base border border-ink-900/10 bg-card p-3.5 shadow-float dark:border-white/12 dark:shadow-float-dark">
          <p className="text-caption font-semibold text-foreground">
            {t('guide.sampleName')}
          </p>
          <p className="mt-0.5 flex items-baseline gap-1">
            <span className="numeric-price text-body-lg font-bold text-foreground">
              <Money amountToman={GUIDE_PRICE_TOMAN} />
            </span>
            <span className="text-micro text-muted-foreground">
              {t('preview.perMonth')}
            </span>
          </p>
          <div className="mt-3 space-y-1.5">
            {BARS.map((width, index) => (
              <div key={index} className="flex items-center gap-1.5">
                <TickIcon className="size-2.5 text-ink-400" />
                <div
                  className={cn(
                    'h-1.5 rounded-full bg-ink-200 dark:bg-ink-600',
                    width
                  )}
                />
              </div>
            ))}
          </div>
          <div className="mt-3.5 flex h-7 w-full items-center justify-center rounded-[0.4375rem] bg-ink-900 text-micro font-semibold text-white dark:bg-white dark:text-ink-900">
            {t('guide.illustrationJoin')}
          </div>
        </div>
      </div>
    </div>
  )
}

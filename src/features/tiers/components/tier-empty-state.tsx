import type { ReactNode } from 'react'
import Image from 'next/image'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Money } from '@/components/common/money'
import {
  ReportsIcon,
  TickSquareIcon,
  WalletIcon,
} from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TIER_PRICE_SHORTCUTS } from '@/features/tiers/schemas/tier'

type Props = {
  onStartGuide: () => void
}

/**
 * The amount on the sample card, as in the design's illustration
 * (`TiersView` @ 4de7f73, 200,000). It is a drawing, not a price.
 */
const SAMPLE_PRICE_TOMAN = TIER_PRICE_SHORTCUTS[2]

/** No tiers yet (`TiersView` empty state @ cfc9734), without the demo toggle. */
export function TierEmptyState({ onStartGuide }: Props) {
  const t = useTranslations('tiers.empty')
  const tPreview = useTranslations('tiers.preview')

  return (
    <Card className="p-6 sm:p-9">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div>
            <p className="mb-2 text-label font-semibold text-brand-600 dark:text-brand-400">
              {t('badge')}
            </p>
            <h2 className="text-title-sm leading-snug font-bold text-foreground sm:text-title-md">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-xl text-body-sm leading-relaxed text-muted-foreground">
              {t('body')}
            </p>
          </div>
          <ul className="space-y-4 pt-1">
            <ValueProp
              icon={<WalletIcon className="size-[1.125rem]" />}
              title={t('incomeTitle')}
              body={t('incomeBody')}
            />
            <ValueProp
              icon={<TickSquareIcon className="size-[1.125rem]" />}
              title={t('startTitle')}
              body={t('startBody')}
            />
            <ValueProp
              icon={<ReportsIcon className="size-[1.125rem]" />}
              title={t('communityTitle')}
              body={t('communityBody')}
            />
          </ul>
          <div className="pt-2">
            <Button type="button" variant="inverse" onClick={onStartGuide}>
              <Plus aria-hidden strokeWidth={2.5} />
              {t('createFirst')}
            </Button>
          </div>
        </div>

        {/* A sample of the card supporters will see; illustration only. */}
        <div className="flex justify-center lg:col-span-5">
          <div className="w-full max-w-[17.8125rem] overflow-hidden rounded-md border border-ink-900/12 bg-card shadow-md dark:border-white/12">
            <div className="relative h-36 w-full overflow-hidden bg-ink-900">
              <Image
                src="/tiers/sample-plan.jpg"
                alt={t('sampleImageAlt')}
                fill
                sizes="285px"
                className="object-cover"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/55 via-black/10 to-transparent"
              />
              <span className="absolute start-3 bottom-3 rounded-sm bg-black/65 px-2.5 py-0.5 text-micro font-semibold text-white backdrop-blur-xs">
                {t('sampleBadge')}
              </span>
            </div>
            <div className="p-5">
              <h3 className="text-subtitle font-semibold text-foreground">
                {t('sampleName')}
              </h3>
              <p className="mt-1.5 flex items-baseline gap-1 text-foreground">
                <span className="numeric-price text-title-md font-bold">
                  <Money amountToman={SAMPLE_PRICE_TOMAN} />
                </span>
                <span className="text-label text-muted-foreground">
                  {tPreview('perMonth')}
                </span>
              </p>
              <button
                type="button"
                onClick={onStartGuide}
                className="mt-4 flex w-full cursor-pointer items-center justify-center rounded-md bg-inverse py-2.5 text-label font-semibold text-inverse-foreground transition-colors hover:bg-inverse/90"
              >
                {t('join')}
              </button>
              <div
                aria-hidden
                className="mt-4 space-y-2 border-t border-ink-900/8 pt-3.5 dark:border-white/8"
              >
                <div className="h-2 w-full rounded-sm bg-ink-100 dark:bg-white/10" />
                <div className="h-2 w-4/5 rounded-sm bg-ink-100 dark:bg-white/10" />
                <div className="h-2 w-3/4 rounded-sm bg-ink-100 dark:bg-white/10" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

function ValueProp({
  icon,
  title,
  body,
}: {
  icon: ReactNode
  title: string
  body: string
}) {
  return (
    <li className="flex items-start gap-3.5">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-md border border-ink-900/8 bg-ink-50 text-ink-800 dark:border-white/10 dark:bg-white/6 dark:text-ink-100"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-body font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-label leading-5 text-muted-foreground">
          {body}
        </p>
      </div>
    </li>
  )
}

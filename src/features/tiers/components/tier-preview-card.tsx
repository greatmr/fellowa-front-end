import Image from 'next/image'
import { Check } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Money } from '@/components/common/money'
import { cn } from '@/lib/utils'

type Props = {
  title: string
  /** `null` while the typed price is not yet a whole number. */
  priceToman: number | null
  description: string
  coverUrl: string | null
  highlighted?: boolean
  /** The server's yearly figures for what is typed; `null` when no yearly plan is on. */
  yearly?: {
    discountPercent: number
    monthlyPrice: number
    yearlyPrice: number
  } | null
  /** Which price the card shows; yearly only when `yearly` is there. */
  interval?: 'monthly' | 'yearly'
  benefits: string[]
  className?: string
}

/**
 * The tier card as a supporter sees it (presentation `TiersView` live preview
 * @ 4de7f73), drawn from the builder's unsaved state. Display only: the price
 * is the typed amount, formatted, never derived.
 */
export function TierPreviewCard({
  title,
  priceToman,
  description,
  coverUrl,
  highlighted = false,
  yearly = null,
  interval = 'monthly',
  benefits,
  className,
}: Props) {
  const t = useTranslations('tiers.preview')
  const format = useFormatter()
  const name = title.trim()

  return (
    <div
      className={cn(
        'mx-auto w-full max-w-tier-card overflow-hidden rounded-md border bg-card shadow-sm',
        className
      )}
    >
      {coverUrl ? (
        <div className="relative h-32 w-full overflow-hidden bg-muted">
          {/* The bucket host is not in `images.remotePatterns`; served as is. */}
          <Image
            src={coverUrl}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
          {highlighted ? (
            <span className="absolute end-2.5 top-2.5 rounded-sm bg-brand-600 px-2 py-0.5 text-micro font-semibold text-white">
              {t('highlighted')}
            </span>
          ) : null}
        </div>
      ) : highlighted ? (
        <p className="bg-brand-600 px-3 py-1 text-center text-micro font-semibold text-white">
          {t('highlightedStrip')}
        </p>
      ) : null}
      <div className="p-5">
        <h3
          dir="auto"
          className={cn(
            'truncate text-subtitle font-semibold',
            name ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {name || t('namePlaceholder')}
        </h3>
        {interval === 'yearly' && yearly !== null && priceToman !== null ? (
          <div className="mt-2.5">
            <div className="flex items-center gap-2">
              <span className="numeric-price text-label font-semibold text-muted-foreground line-through">
                <Money amountToman={priceToman} />
              </span>
              <span className="numeric-price rounded-sm bg-success/10 px-1.5 py-0.5 text-micro font-bold text-success">
                {t('discount', {
                  percent: format.number(yearly.discountPercent / 100, {
                    style: 'percent',
                  }),
                })}
              </span>
            </div>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="numeric-price text-title-md font-bold text-foreground">
                <Money amountToman={yearly.monthlyPrice} />
              </span>
              <span className="text-caption font-medium text-muted-foreground">
                {t('perMonth')}
              </span>
            </p>
            <p className="numeric-price mt-1 text-caption text-muted-foreground">
              {t('yearlyPayment')} <Money amountToman={yearly.yearlyPrice} />
            </p>
          </div>
        ) : (
          <p className="mt-2.5 flex items-baseline gap-1.5">
            <span
              className={cn(
                'numeric-price text-title-md font-bold',
                priceToman === null
                  ? 'text-ink-300 dark:text-ink-600'
                  : 'text-foreground'
              )}
            >
              <Money amountToman={priceToman ?? 0} />
            </span>
            <span className="text-caption font-medium text-muted-foreground">
              {t('perMonth')}
            </span>
          </p>
        )}
        {description.trim() ? (
          <p
            dir="auto"
            className="mt-3 text-label leading-5 whitespace-pre-wrap text-muted-foreground"
          >
            {description}
          </p>
        ) : null}
        {/* Not a control: the preview shows the supporter's button. */}
        <div
          aria-hidden
          className="mt-4 flex w-full items-center justify-center rounded-md bg-inverse py-2.5 text-label font-semibold text-inverse-foreground"
        >
          {t('join')}
        </div>
        {benefits.length > 0 ? (
          <ul className="mt-4 space-y-2 border-t pt-3.5">
            {benefits.map((benefit, index) => (
              <li
                key={`${index}-${benefit}`}
                className="flex items-start gap-2 text-label leading-5 text-foreground"
              >
                <Check
                  aria-hidden
                  className="mt-1 size-3.5 shrink-0"
                  strokeWidth={2.5}
                />
                <span dir="auto">{benefit}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 border-t pt-3 text-center text-caption text-muted-foreground">
            {t('benefitsEmpty')}
          </p>
        )}
      </div>
    </div>
  )
}

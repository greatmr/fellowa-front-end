'use client'

import Image from 'next/image'
import { Check, Edit3 } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Money, useFormatMoney } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import type { Tier } from '@/features/tiers/types/tier'
import { cn } from '@/lib/utils'

const VISIBLE_BENEFITS = 4

type Props = {
  tier: Tier
  onEdit: (tier: Tier) => void
}

/**
 * A tier in the owner's list (presentation `TiersView` grid @ 4de7f73). The
 * cover is `GET /tire`'s `cover.url` (BE-TIER-07); no image when there is none.
 * An archived tier is greyed and says enrolment has stopped (BE-TIER-09).
 */
export function TierCard({ tier, onEdit }: Props) {
  const t = useTranslations('tiers')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const hidden = tier.benefits.length - VISIBLE_BENEFITS
  const coverUrl = tier.cover?.url

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-md border bg-card shadow-xs transition-all duration-200 hover:shadow-md motion-safe:hover:-translate-y-0.5">
      {coverUrl ? (
        <div className="relative h-32 w-full overflow-hidden bg-muted">
          {/* The bucket host is not in `images.remotePatterns`; served as is. */}
          <Image
            src={coverUrl}
            alt={t('card.coverAlt', { title: tier.title })}
            fill
            unoptimized
            className={cn(
              'object-cover transition-transform duration-500 motion-safe:group-hover:scale-105',
              tier.archived && 'opacity-75 grayscale'
            )}
          />
          {tier.archived ? (
            <span className="absolute start-2.5 top-2.5 rounded-sm bg-ink-900/80 px-2 py-0.5 text-micro font-semibold text-white backdrop-blur-xs">
              {t('card.stopped')}
            </span>
          ) : tier.highlighted ? (
            <span className="absolute start-2.5 top-2.5 rounded-sm bg-brand-600 px-2 py-0.5 text-micro font-semibold text-white">
              {t('card.highlighted')}
            </span>
          ) : null}
        </div>
      ) : tier.archived ? (
        <p className="bg-ink-200/80 px-4 py-1 text-center text-micro font-semibold text-ink-700 dark:bg-white/10 dark:text-ink-200">
          {t('card.stoppedArchived')}
        </p>
      ) : tier.highlighted ? (
        <p className="bg-brand-600 px-4 py-1 text-center text-micro font-semibold text-white">
          {t('card.highlightedStrip')}
        </p>
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <h2 dir="auto" className="text-subtitle font-semibold text-foreground">
          {tier.title}
        </h2>
        <p className="mt-1 text-title-md font-bold text-foreground">
          <span className="numeric-price">
            <Money amountToman={tier.priceToman} />
          </span>{' '}
          <span className="text-label font-normal text-muted-foreground">
            {t('card.perMonth')}
          </span>
        </p>
        {tier.yearlyDiscountPercent !== null &&
        tier.yearlyMonthlyPrice !== null &&
        tier.yearlyPrice !== null ? (
          <p className="numeric-price mt-1 text-caption font-medium text-success">
            {t('card.yearly', {
              monthly: formatMoney(tier.yearlyMonthlyPrice),
              percent: format.number(tier.yearlyDiscountPercent / 100, {
                style: 'percent',
              }),
              total: formatMoney(tier.yearlyPrice),
            })}
          </p>
        ) : null}
        {tier.description ? (
          <p
            dir="auto"
            className="mt-2.5 line-clamp-2 text-label leading-5 text-muted-foreground"
          >
            {tier.description}
          </p>
        ) : null}
        {tier.benefits.length > 0 ? (
          <ul className="mt-4 flex-1 space-y-2 border-t pt-3 text-label leading-5 text-foreground">
            {tier.benefits.slice(0, VISIBLE_BENEFITS).map((benefit) => (
              <li key={benefit.id} className="flex items-start gap-2">
                <Check
                  aria-hidden
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={2.5}
                />
                <span dir="auto" className="line-clamp-1">
                  {benefit.title}
                </span>
              </li>
            ))}
            {hidden > 0 ? (
              <li className="text-caption font-medium text-muted-foreground">
                {t.rich('card.moreBenefits', {
                  count: format.number(hidden),
                  // The sign stays before its digits in RTL.
                  ltr: (chunks) => (
                    <span dir="ltr" className="inline-block">
                      {chunks}
                    </span>
                  ),
                })}
              </li>
            ) : null}
          </ul>
        ) : null}
        <div className="mt-5 flex items-center justify-between gap-2 border-t pt-3 text-label">
          <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
            <span className="numeric">
              {t('card.benefits', {
                count: tier.benefits.length,
                formatted: format.number(tier.benefits.length),
              })}
            </span>
            {/* Owner-only (BE-TIER-06): pending and active seats. */}
            {tier.archived && tier.seatsTaken > 0 ? (
              <span className="numeric text-caption text-amber-600 dark:text-amber-400">
                {'· '}
                {t('card.members', { count: format.number(tier.seatsTaken) })}
              </span>
            ) : null}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(tier)}
          >
            <Edit3 aria-hidden />
            {t('edit')}
          </Button>
        </div>
      </div>
    </article>
  )
}

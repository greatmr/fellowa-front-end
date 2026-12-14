'use client'

import { ArrowUpLeft, Users } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DATE_FORMAT } from '@/features/memberships/lib/date-format'
import type { SupporterMembership } from '@/features/memberships/types/memberships'
import { Link } from '@/i18n/navigation'
import { publicPageTitle } from '@/lib/page-name'
import { httpUrlOrNull } from '@/lib/url'

/**
 * A membership card (presentation `PayoutsView.tsx:1586-1640` @ `4de7f73`). The
 * price is the membership's snapshot, not the tier's price today. A page whose
 * public fields are all `null` (unpublished, or its owner deleted) gives a
 * nameless card: the design has no text for it. Not ported: the yearly cycle
 * and its "÷ 12" monthly equivalent (`:257-261`), which have no basis in the
 * schema. A scheduled downgrade (`scheduledTier`, FEL-SUBS-S06) is not shown:
 * the design has no place for it, so the price is the current period's, not
 * necessarily what the next renewal charges.
 */
export function MembershipCard({
  membership,
  onCancel,
}: {
  membership: SupporterMembership
  onCancel: (membership: SupporterMembership) => void
}) {
  const t = useTranslations('memberships.card')
  const format = useFormatter()
  const title = publicPageTitle(membership.page)
  const avatar = httpUrlOrNull(membership.page.avatar)
  const alias = membership.page.alias

  return (
    <Card className="justify-between gap-4 p-4">
      <div className="flex items-start gap-3">
        <Avatar className="size-11 shrink-0 border">
          {avatar ? (
            <AvatarImage src={avatar} alt="" className="object-cover" />
          ) : null}
          <AvatarFallback className="text-body font-bold">
            {title?.initial ?? ''}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            {title && alias ? (
              <Link
                href={`/${alias}`}
                className="inline-flex min-w-0 items-center gap-1 text-body font-semibold text-foreground transition-colors hover:text-brand-600 dark:hover:text-brand-400"
              >
                <bdi className="truncate">{title.name}</bdi>
                <ArrowUpLeft
                  className="size-3.5 shrink-0 ltr:-scale-x-100"
                  aria-hidden
                />
              </Link>
            ) : (
              <p className="truncate text-body font-semibold text-foreground">
                {title ? <bdi>{title.name}</bdi> : null}
              </p>
            )}
            <Badge variant="money">{t('active')}</Badge>
          </div>
          <p className="mt-1 text-label text-muted-foreground">
            <bdi>{t('tier', { title: membership.tier.title })}</bdi>
            <span className="mx-1.5 text-ink-300 dark:text-ink-600" aria-hidden>
              ·
            </span>
            <span className="numeric-price font-semibold text-foreground">
              <Money amountToman={membership.priceToman} />
            </span>{' '}
            {t('perMonth')}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <span className="numeric text-caption text-muted-foreground">
          {t.rich('nextRenewal', {
            date: membership.endsAt
              ? format.dateTime(new Date(membership.endsAt), DATE_FORMAT)
              : '—',
            b: (chunks) => (
              <strong className="font-medium text-ink-700 dark:text-ink-200">
                {chunks}
              </strong>
            ),
          })}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onCancel(membership)}
        >
          {t('cancel')}
        </Button>
      </div>
    </Card>
  )
}

/** The grid (`:217`), or `empty` when there is nothing to show. */
export function MembershipsGrid({
  items,
  empty,
  onCancel,
}: {
  items: readonly SupporterMembership[]
  empty: ReactNode
  onCancel: (membership: SupporterMembership) => void
}) {
  if (items.length === 0) return empty
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      {items.map((membership) => (
        <MembershipCard
          key={membership.id}
          membership={membership}
          onCancel={onCancel}
        />
      ))}
    </div>
  )
}

/** The empty card (`PayoutsView.tsx:1543-1580`): none yet, or no match. */
export function MembershipsEmpty({
  filtered,
  onClearSearch,
}: {
  filtered: boolean
  onClearSearch: () => void
}) {
  const t = useTranslations('memberships')
  return (
    <Card className="items-center gap-2.5 px-6 py-12 text-center">
      <div
        className="flex size-11 items-center justify-center rounded-md border bg-muted/70 text-ink-400"
        aria-hidden
      >
        <Users className="size-5" strokeWidth={1.6} />
      </div>
      <p className="text-body font-semibold text-foreground">
        {filtered ? t('empty.noMatchTitle') : t('empty.noneTitle')}
      </p>
      <p className="max-w-sm text-label leading-5 text-muted-foreground">
        {filtered ? t('empty.noMatchBody') : t('empty.noneBody')}
      </p>
      {filtered ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClearSearch}
          className="mt-1"
        >
          {t('empty.clearSearch')}
        </Button>
      ) : null}
    </Card>
  )
}

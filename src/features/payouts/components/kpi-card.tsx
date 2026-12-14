import type { ReactNode } from 'react'

import { Money } from '@/components/common/money'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

/** The neutral icon box of a KPI card. */
export const NEUTRAL_KPI_ICON =
  'bg-ink-900/4 text-muted-foreground dark:bg-white/6 dark:text-ink-300'

/** One money KPI (reports and payments headline cards). */
export function KpiCard({
  label,
  icon,
  iconClassName,
  amountToman,
  className,
  labelClassName = 'text-muted-foreground',
  valueClassName = 'text-foreground',
  unitClassName = 'text-muted-foreground',
  note,
}: {
  label: string
  icon: ReactNode
  iconClassName: string
  /** `null` when the back-end has no figure: shown as a dash. */
  amountToman: number | null
  className?: string
  labelClassName?: string
  valueClassName?: string
  unitClassName?: string
  /** A short remark after the unit, styled as the unit. */
  note?: string
}) {
  return (
    <Card className={cn('gap-0 p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn('text-label', labelClassName)}>{label}</p>
        <div
          className={cn(
            'flex size-7 items-center justify-center rounded-sm',
            iconClassName
          )}
          aria-hidden
        >
          {icon}
        </div>
      </div>
      <p
        className={cn(
          'numeric-price mt-2 text-title-sm font-bold',
          valueClassName
        )}
      >
        {amountToman === null ? (
          '—'
        ) : (
          <Money
            amountToman={amountToman}
            unitClassName={cn('text-label font-medium', unitClassName)}
          />
        )}
        {note ? (
          <span className={cn('text-label font-medium', unitClassName)}>
            {' '}
            {note}
          </span>
        ) : null}
      </p>
    </Card>
  )
}

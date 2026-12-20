import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import { LogoMark } from '@/components/brand/fellowa-logo'
import { cn } from '@/lib/utils'

/**
 * The block every auth screen opens with (presentation auth screens @
 * fdb5f6c): the brand tile, the title and one line under it. The address step
 * uses the dark tile with its own glyph.
 */
export function AuthScreenHeading({
  title,
  description,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('text-center', className)}>
      <div className="mb-4 flex justify-center">
        <LogoMark variant="primary" className="h-9 w-auto" />
      </div>
      <h1 className="mb-2 text-headline font-bold text-foreground">{title}</h1>
      {description ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  )
}

/**
 * "Step x of y" over one bar per step, the done ones in the foreground colour
 * (presentation `AuthLayout`).
 */
export function AuthStepIndicator({
  current,
  total,
}: {
  current: number
  total: number
}) {
  const t = useTranslations('auth.layout')
  return (
    <div className="mb-6 w-full">
      <p className="mb-2 text-body-sm font-semibold text-muted-foreground">
        {t('progress', { current, total })}
      </p>
      <div
        role="progressbar"
        aria-label={t('progressLabel')}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        className="flex w-full gap-1.5"
      >
        {Array.from({ length: total }, (_, index) => (
          <div
            key={index}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors duration-300',
              index < current ? 'bg-brand-600' : 'bg-ink-200'
            )}
          />
        ))}
      </div>
    </div>
  )
}

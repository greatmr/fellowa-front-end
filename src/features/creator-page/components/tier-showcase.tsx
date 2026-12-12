'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { createContext, type ReactNode, use, useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

/** Cards side by side: three from `lg`, two from `sm`, one below. */
function visibleFor(width: number) {
  if (width >= 1024) return 3
  if (width >= 640) return 2
  return 1
}

/** How many cards the row shows now: the owner's bar below is as wide. */
const ShownCountContext = createContext(3)

/**
 * The owner's management bar under the tier cards (presentation
 * `CreatorProfileView` :1394-1417 @ cfc9734): as wide as the cards above
 * (one, two or three) and stacked and centred under a single card. Pass it
 * as `footer` of {@link TierShowcase}.
 */
export function TierManagementBar({ children }: { children: ReactNode }) {
  const shown = use(ShownCountContext)
  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-900/10 bg-card px-4 py-3 dark:border-white/10',
        shown === 1 && 'max-w-[22.5rem] flex-col text-center',
        shown === 2 && 'max-w-[46.25rem]',
        shown >= 3 && 'max-w-5xl'
      )}
    >
      {children}
    </div>
  )
}

/**
 * The Tiers tab's centred row of tier cards (presentation
 * `CreatorProfileView` :1148-1428 @ af4966f): one, two or three cards at the
 * design's widths, and past what fits, a carousel with side carets (from
 * `md`), dots, a "1 to 3 of 5" line and phone carets. Starts at three, as
 * the prototype does, until the window's width is known. The carets point
 * the way the row moves in either direction (`rtl:` mirrors them).
 */
export function TierShowcase({
  cards,
  footer = null,
}: {
  cards: ReactNode[]
  /** Under the row and its carousel controls (the owner's bar). */
  footer?: ReactNode
}) {
  const t = useTranslations('creatorPage.tierShowcase')
  const format = useFormatter()
  const [visible, setVisible] = useState(3)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const update = () => setVisible(visibleFor(window.innerWidth))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  const maxIndex = Math.max(0, cards.length - visible)
  const start = Math.min(index, maxIndex)
  const carousel = cards.length > visible
  const shown = carousel ? cards.slice(start, start + visible) : cards
  const previous = () => setIndex(Math.max(0, start - 1))
  const next = () => setIndex(Math.min(maxIndex, start + 1))

  const sideCaret = (
    direction: 'previous' | 'next',
    disabled: boolean,
    onClick: () => void
  ) => (
    <button
      type="button"
      // `aria-disabled`, not `disabled`, so focus stays on a caret that
      // reaches the end; the click is a no-op there (the index is clamped).
      onClick={onClick}
      aria-disabled={disabled}
      aria-label={t(direction)}
      className={cn(
        'hidden size-11 shrink-0 items-center justify-center rounded-full border bg-card shadow-sm transition-all md:flex',
        disabled
          ? 'cursor-not-allowed border-border text-muted-foreground opacity-50'
          : 'border-input text-foreground hover:bg-accent hover:shadow-md'
      )}
    >
      {direction === 'previous' ? (
        <ChevronRightIcon aria-hidden className="size-5 ltr:rotate-180" />
      ) : (
        <ChevronLeftIcon aria-hidden className="size-5 ltr:rotate-180" />
      )}
    </button>
  )

  const phoneCaret = (
    direction: 'previous' | 'next',
    disabled: boolean,
    onClick: () => void
  ) => (
    <button
      type="button"
      // `aria-disabled`, not `disabled`, so focus stays on a caret that
      // reaches the end; the click is a no-op there (the index is clamped).
      onClick={onClick}
      aria-disabled={disabled}
      aria-label={t(direction)}
      className="flex size-9 items-center justify-center rounded-md border border-input bg-card text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-40 md:hidden"
    >
      {direction === 'previous' ? (
        <ChevronRightIcon aria-hidden className="size-4 ltr:rotate-180" />
      ) : (
        <ChevronLeftIcon aria-hidden className="size-4 ltr:rotate-180" />
      )}
    </button>
  )

  return (
    <div className="grid gap-5">
      <div className="relative flex items-center justify-center gap-3 sm:gap-4">
        {carousel ? sideCaret('previous', start === 0, previous) : null}
        <ul
          className={cn(
            'mx-auto grid w-full gap-5',
            shown.length === 1 && 'max-w-[22.5rem] grid-cols-1',
            shown.length === 2 && 'max-w-[46.25rem] grid-cols-1 sm:grid-cols-2',
            shown.length >= 3 &&
              'max-w-5xl grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          )}
        >
          {shown.map((card, offset) => (
            <li key={start + offset} className="flex">
              {card}
            </li>
          ))}
        </ul>
        {carousel ? sideCaret('next', start >= maxIndex, next) : null}
      </div>

      {carousel ? (
        <div className="flex items-center justify-center gap-3 pt-1">
          {phoneCaret('previous', start === 0, previous)}
          <div className="flex items-center gap-1.5">
            {Array.from({ length: maxIndex + 1 }, (_, page) => (
              <button
                key={page}
                type="button"
                aria-label={t('page', { page: format.number(page + 1) })}
                aria-current={page === start ? 'true' : undefined}
                onClick={() => setIndex(page)}
                // The dot stays 8px; the inset widens the hit area to 24px.
                className={cn(
                  'relative h-2 rounded-full transition-all after:absolute after:-inset-2',
                  page === start
                    ? 'w-6 bg-inverse'
                    : 'w-2 bg-foreground/20 hover:bg-foreground/40'
                )}
              />
            ))}
          </div>
          <span
            aria-live="polite"
            className="numeric text-caption font-medium text-muted-foreground"
          >
            {t('range', {
              from: format.number(start + 1),
              to: format.number(Math.min(cards.length, start + visible)),
              total: format.number(cards.length),
            })}
          </span>
          {phoneCaret('next', start >= maxIndex, next)}
        </div>
      ) : null}
      {footer ? (
        <ShownCountContext value={shown.length}>{footer}</ShownCountContext>
      ) : null}
    </div>
  )
}

'use client'

import { useState } from 'react'

import { cn } from '@/lib/utils'

export type Bar = {
  key: string
  /** Under the bar. */
  label: string
  value: number
  /** The value as text: the tooltip and the screen reader's line. */
  text: string
  /** The whole bar for a screen reader. */
  description: string
}

/**
 * The design's bar chart (`PayoutsView.tsx:1262-1322`, `:1736-1780` @
 * `4de7f73`), shared by the earnings and membership trends. Heights are a
 * ratio of API integers, for layout only.
 */
export function BarChart({
  bars,
  busy,
  barClassName,
  activeClassName,
  emptyClassName,
  minPercent,
  className,
}: {
  bars: Bar[]
  /** A new series is loading; the previous one stays on screen. */
  busy: boolean
  barClassName: string
  activeClassName: string
  /** Draws a stub for a zero bucket; without it, a zero bucket has no bar. */
  emptyClassName?: string
  /** The floor that keeps a small bar visible. */
  minPercent: number
  className?: string
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const max = Math.max(1, ...bars.map((bar) => bar.value))

  return (
    <ul
      aria-busy={busy}
      className={cn(
        'flex items-end pt-6 transition-opacity',
        busy && 'opacity-60',
        className
      )}
    >
      {bars.map((bar, index) => {
        const empty = bar.value <= 0
        const height = empty
          ? emptyClassName
            ? 4
            : 0
          : Math.max(minPercent, (bar.value / max) * 100)
        const active = hovered === index
        return (
          <li
            key={bar.key}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            className="relative flex h-full flex-1 flex-col items-center gap-2"
          >
            <span className="sr-only">{bar.description}</span>
            {active ? (
              <div
                aria-hidden
                className="pointer-events-none absolute -top-6 z-10 rounded-sm bg-ink-900 px-2 py-0.5 text-micro font-semibold whitespace-nowrap text-white shadow-xs dark:bg-white dark:text-ink-950"
              >
                {bar.text}
              </div>
            ) : null}
            <div className="flex w-full flex-1 items-end" aria-hidden>
              <div
                className={cn(
                  'w-full cursor-pointer rounded-t-sm transition-all duration-200',
                  empty && emptyClassName
                    ? emptyClassName
                    : active
                      ? activeClassName
                      : barClassName
                )}
                style={{ height: `${height}%` }}
              />
            </div>
            <span
              aria-hidden
              className="text-caption font-medium whitespace-nowrap text-muted-foreground"
            >
              {bar.label}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

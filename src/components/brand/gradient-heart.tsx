import { cn } from '@/lib/utils'

import {
  GRADIENT_HEART_VIEWBOX,
  GRADIENT_HEARTS_LAYERS,
} from './fellowa-gradient-heart-paths'

type Tone = 'amber' | 'violet'

function Drawing({
  scheme,
  tone,
  className,
}: {
  scheme: 'light' | 'dark'
  tone: Tone
  className?: string
}) {
  return (
    <svg
      viewBox={GRADIENT_HEART_VIEWBOX[`${tone}-${scheme}`]}
      aria-hidden
      className={className}
    >
      {GRADIENT_HEARTS_LAYERS.map(([d, fill]) => (
        <path key={`${d}${fill}`} d={d} fill={fill} />
      ))}
    </svg>
  )
}

/**
 * The layered gradient heart for goals and milestones (brand kit Asset 19;
 * presentation `FellowaGradientHeart`). Follows the theme: the light drawing
 * in light mode, the dark one in dark mode.
 */
export function GradientHeart({
  tone,
  className,
}: {
  tone: Tone
  className?: string
}) {
  return (
    <>
      <Drawing
        scheme="light"
        tone={tone}
        className={cn('shrink-0 dark:hidden', className)}
      />
      <Drawing
        scheme="dark"
        tone={tone}
        className={cn('hidden shrink-0 dark:block', className)}
      />
    </>
  )
}

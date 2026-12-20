import { cn } from '@/lib/utils'

import {
  RINGS_6,
  RINGS_6_VIEWBOX,
  RINGS_7,
  RINGS_7_VIEWBOX,
  RINGS_16,
  RINGS_16_VIEWBOX,
} from './fellowa-pattern-paths'

const patterns = {
  'rings-6': { viewBox: RINGS_6_VIEWBOX, elements: RINGS_6 },
  'rings-7': { viewBox: RINGS_7_VIEWBOX, elements: RINGS_7 },
  'rings-16': { viewBox: RINGS_16_VIEWBOX, elements: RINGS_16 },
} as const

/**
 * The official concentric heart-wave pattern (brand kit Assets 1 and 3;
 * presentation `FellowaWavePattern`). Decorative: it strokes in
 * `currentColor`, so tint and fade it with `text-*` and `opacity-*`.
 */
export function WavePattern({
  variant,
  className,
  ...props
}: Omit<React.SVGProps<SVGSVGElement>, 'viewBox' | 'children'> & {
  variant: keyof typeof patterns
}) {
  const { viewBox, elements } = patterns[variant]

  return (
    <svg
      viewBox={viewBox}
      fill="none"
      aria-hidden
      className={cn('pointer-events-none select-none', className)}
      {...props}
    >
      {elements.map((el, index) => {
        const [tag, geometry, strokeWidth, opacity, stroked] = el
        const common = {
          fill: 'none',
          stroke: stroked ? 'currentColor' : 'none',
          strokeWidth,
          opacity,
        }
        return tag === 'circle' ? (
          <circle
            key={index}
            cx={geometry[0]}
            cy={geometry[1]}
            r={geometry[2]}
            {...common}
          />
        ) : (
          <path key={index} d={geometry} strokeMiterlimit="10" {...common} />
        )
      })}
    </svg>
  )
}

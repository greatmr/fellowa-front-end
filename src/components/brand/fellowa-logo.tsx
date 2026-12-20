import { cn } from '@/lib/utils'

import {
  LOCKUP_CURVE,
  LOCKUP_HEART,
  LOCKUP_WORD,
  MARK_CURVE,
  MARK_HEART,
  WORDMARK_FA,
} from './fellowa-logo-paths'
import { HEART } from './fellowa-pattern-paths'

/*
 * The official Fellowa logo (brand kit Assets 4–16; presentation
 * `icons/FellowaBrand.tsx` @ a20b536). Vectors in `fellowa-logo-paths.ts`;
 * colours are tokens from `tailwind.config.ts`. Size with `className`
 * (`h-… w-auto`), as the design does.
 */

type SvgProps = Omit<React.SVGProps<SVGSVGElement>, 'viewBox' | 'children'>

const markFill = {
  /** Amber heart, violet curve; the curve lightens in dark mode (Asset 9). */
  auto: {
    heart: 'fill-amber-500',
    curve: 'fill-brand-600 dark:fill-logo-dark',
  },
  primary: { heart: 'fill-amber-500', curve: 'fill-brand-600' },
  amber: { heart: 'fill-amber-500', curve: 'fill-amber-500' },
  violet: { heart: 'fill-brand-600', curve: 'fill-brand-600' },
  white: { heart: 'fill-white', curve: 'fill-white' },
  ink: { heart: 'fill-ink-900', curve: 'fill-ink-900' },
  current: { heart: 'fill-current', curve: 'fill-current' },
} as const

/** The symbol: «ف» curve with the heart (Assets 9–13). */
export function LogoMark({
  variant = 'auto',
  className,
  ...props
}: SvgProps & { variant?: keyof typeof markFill }) {
  const fill = markFill[variant]
  return (
    <svg
      viewBox="0 0 380.77 256.87"
      aria-hidden
      className={cn('shrink-0', className)}
      {...props}
    >
      <path d={MARK_HEART} className={fill.heart} />
      <path d={MARK_CURVE} className={fill.curve} />
    </svg>
  )
}

const wordFill = {
  auto: 'fill-ink-900 dark:fill-ink-50',
  light: 'fill-ink-50',
  dark: 'fill-ink-900',
  muted: 'fill-ink-500',
  current: 'fill-current',
} as const

/** The Persian wordmark «فلووا» (Assets 4 and 6). */
export function WordmarkFa({
  variant = 'auto',
  className,
  ...props
}: SvgProps & { variant?: keyof typeof wordFill }) {
  return (
    <svg
      viewBox="0 0 406.77 216.46"
      aria-hidden
      className={cn('shrink-0', className)}
      {...props}
    >
      {WORDMARK_FA.map((d) => (
        <path key={d} d={d} className={wordFill[variant]} />
      ))}
    </svg>
  )
}

const lockupFill = {
  /** Asset 14: on a light surface. */
  light: {
    heart: 'fill-amber-500',
    curve: 'fill-brand-600',
    word: 'fill-ink-500',
  },
  /** Asset 15: on violet. */
  violet: {
    heart: 'fill-amber-500',
    curve: 'fill-amber-500',
    word: 'fill-ink-50',
  },
  /** Asset 16: on amber. */
  amber: {
    heart: 'fill-logo-deep',
    curve: 'fill-logo-deep',
    word: 'fill-ink-50',
  },
  /** Light surface in light mode, dark surface in dark mode. */
  auto: {
    heart: 'fill-amber-500',
    curve: 'fill-brand-600 dark:fill-amber-500',
    word: 'fill-ink-500 dark:fill-ink-50',
  },
} as const

/** Mark and wordmark together (Assets 14–16). */
export function LogoLockup({
  variant = 'auto',
  className,
  ...props
}: SvgProps & { variant?: keyof typeof lockupFill }) {
  const fill = lockupFill[variant]
  return (
    <svg
      viewBox="0 0 824.02 256.87"
      aria-hidden
      className={cn('shrink-0', className)}
      {...props}
    >
      <path d={LOCKUP_HEART} className={fill.heart} />
      <path d={LOCKUP_CURVE} className={fill.curve} />
      {LOCKUP_WORD.map((d) => (
        <path key={d} d={d} className={fill.word} />
      ))}
    </svg>
  )
}

/**
 * The geometric heart (brand kit Asset 17) for like, support and goal icons.
 * Outlined by default, solid with `filled`; takes its colour from
 * `currentColor` (presentation `FellowaHeart`: viewBox padded for the stroke).
 */
export function LogoHeart({
  filled = false,
  className,
  ...props
}: SvgProps & { filled?: boolean }) {
  return (
    <svg
      viewBox="-12 -12 195.09 190.31"
      aria-hidden
      className={cn('shrink-0', className)}
      {...props}
    >
      <path
        d={HEART}
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={filled ? 6.4 : 16}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

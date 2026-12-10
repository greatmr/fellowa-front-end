import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Surface, focus and error of a text field, shared by `Input` and `Textarea`
 * (presentation `ui/Input` `INPUT_FOCUS_CLASS` / `INPUT_ERROR_CLASS` @
 * cfc9734, FE-FND-13): an ink hairline, a brand border with a 1px inset ring
 * on focus, red for an invalid value (`aria-invalid`, which `FormControl`
 * sets). Palette values, not semantic tokens, because `surface="light"` must
 * keep its light colours inside a dark page.
 */
const fieldVariants = cva(
  'border placeholder:font-normal placeholder:text-ink-400 disabled:cursor-not-allowed',
  {
    variants: {
      surface: {
        auto: 'border-ink-900/15 bg-card text-ink-900 focus-visible:border-brand-600 focus-visible:ring-1 focus-visible:ring-brand-600 focus-visible:ring-inset disabled:bg-ink-100/80 disabled:text-ink-500 aria-invalid:border-red-500 aria-invalid:focus-visible:border-red-500 aria-invalid:focus-visible:ring-red-500 dark:border-white/15 dark:text-white dark:focus-visible:border-brand-500 dark:focus-visible:ring-brand-500 dark:disabled:bg-white/6 dark:disabled:text-ink-400 dark:aria-invalid:border-red-500/80 dark:aria-invalid:focus-visible:border-red-500 dark:aria-invalid:focus-visible:ring-red-500',
        /** Light in both themes: the auth frame's form column. */
        light:
          'border-ink-900/15 bg-white text-ink-900 focus-visible:border-brand-600 focus-visible:ring-1 focus-visible:ring-brand-600 focus-visible:ring-inset disabled:bg-ink-100/80 disabled:text-ink-500 aria-invalid:border-red-500 aria-invalid:focus-visible:border-red-500 aria-invalid:focus-visible:ring-red-500',
      },
    },
    defaultVariants: { surface: 'auto' },
  }
)

const inputVariants = cva(
  'flex w-full min-w-0 rounded-md px-3.5 font-medium transition-colors outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
  {
    variants: {
      /** Presentation `inputSize`: 44px, or 40px for compact rows. */
      inputSize: {
        default: 'h-11 text-body',
        sm: 'h-10 text-body-sm',
      },
      variant: {
        default: '',
        // Presentation `CompleteAccountScreen` @ 01fb04d: a muted well with no
        // edge that turns to the card surface on focus. Dark keeps a hairline
        // so the well is not lost on the card.
        filled:
          'border-transparent bg-muted focus-visible:bg-card dark:border-transparent dark:not-aria-invalid:not-focus-visible:border-input',
      },
    },
    defaultVariants: { inputSize: 'default', variant: 'default' },
  }
)

/**
 * Typing direction of a text control (FE-I18N-02, owner 2026-12-06). Leave it
 * out and the control follows the page (`rtl` in `fa`). `ltr` is for values
 * that are left-to-right by nature: URLs, emails, phone numbers, usernames,
 * card numbers, codes. `auto` is not offered: it turns the box LTR on a Latin
 * or digit first character, away from its placeholder, padding and adornments.
 */
export type ControlDirection = 'ltr' | 'rtl'

/** Types whose value is always LTR: their control is LTR unless `dir` says otherwise. */
const LTR_TYPES: ReadonlySet<string> = new Set(['email', 'url', 'tel'])

function Input({
  className,
  type,
  variant = 'default',
  inputSize = 'default',
  surface = 'auto',
  dir,
  ...props
}: Omit<React.ComponentProps<'input'>, 'dir'> &
  VariantProps<typeof inputVariants> &
  VariantProps<typeof fieldVariants> & { dir?: ControlDirection }) {
  return (
    <input
      type={type}
      dir={
        dir ?? (type !== undefined && LTR_TYPES.has(type) ? 'ltr' : undefined)
      }
      data-slot="input"
      data-variant={variant}
      data-size={inputSize}
      className={cn(
        fieldVariants({ surface }),
        inputVariants({ inputSize, variant }),
        className
      )}
      {...props}
    />
  )
}

export { fieldVariants, Input, inputVariants }

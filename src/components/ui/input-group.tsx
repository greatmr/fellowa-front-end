'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/**
 * An input with a prefix or suffix (a unit, a domain, an icon) in the
 * registry's `input-group` shape. The addon is a flex sibling of the input,
 * not an overlay, so typed text can never run under it, in either direction.
 * Brand deltas: logical `inline-start`/`inline-end` padding, `h-10` as
 * `Input`, no block (top/bottom) addons, `InputGroupText`/`Button`/`Textarea`
 * not vendored until a caller needs them.
 *
 * Direction: put `dir` on the **group**, never on the input, so the addon's
 * side and the text's side are decided by the same direction. Leave it out
 * to follow the page; `dir="ltr"` only for values that are LTR by nature.
 */
function InputGroup({
  className,
  dir,
  ...props
}: Omit<React.ComponentProps<'div'>, 'dir'> & { dir?: 'ltr' | 'rtl' }) {
  return (
    <div
      data-slot="input-group"
      role="group"
      dir={dir}
      className={cn(
        'group/input-group relative flex h-10 w-full min-w-0 items-center rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] outline-none',
        'has-[>[data-align=inline-start]]:[&>input]:ps-2',
        'has-[>[data-align=inline-end]]:[&>input]:pe-2',
        // `>input`, not the registry's `[data-slot=input-group-control]`:
        // `FormControl` replaces the input's `data-slot` with its own.
        'has-[>input:focus-visible]:border-ring has-[>input:focus-visible]:ring-[3px] has-[>input:focus-visible]:ring-ring/50',
        'has-[>input[aria-invalid=true]]:border-destructive has-[>input[aria-invalid=true]]:ring-destructive/20',
        'has-[>input:disabled]:opacity-50',
        className
      )}
      {...props}
    />
  )
}

const inputGroupAddonVariants = cva(
  "flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-label font-medium whitespace-nowrap text-muted-foreground select-none [&>svg:not([class*='size-'])]:size-4",
  {
    variants: {
      align: {
        'inline-start': 'order-first ps-3',
        'inline-end': 'order-last pe-3',
      },
    },
    defaultVariants: { align: 'inline-start' },
  }
)

function InputGroupAddon({
  className,
  align = 'inline-start',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(event) => {
        // A click on the addon's text types into the input, as on a label.
        if (event.target instanceof Element && event.target.closest('button')) {
          return
        }
        event.currentTarget.parentElement?.querySelector('input')?.focus()
      }}
      {...props}
    />
  )
}

function InputGroupInput({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'dir'>) {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(
        'h-full flex-1 rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0 disabled:opacity-100 dark:bg-transparent',
        className
      )}
      {...props}
    />
  )
}

export { InputGroup, InputGroupAddon, InputGroupInput }

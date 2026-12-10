import * as React from 'react'

import { fieldVariants, type ControlDirection } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/**
 * Presentation `ui/Textarea` @ cfc9734 (FE-FND-13): the field surface, focus
 * and error of `Input`, 13px on a 24px line, fixed size from `rows`.
 * `dir`: leave it out to follow the page; see {@link ControlDirection}.
 */
function Textarea({
  className,
  ...props
}: Omit<React.ComponentProps<'textarea'>, 'dir'> & { dir?: ControlDirection }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldVariants({ surface: 'auto' }),
        'flex w-full resize-none rounded-md px-4 py-3 text-body-sm leading-6 transition-colors outline-none',
        className
      )}
      {...props}
    />
  )
}

export { Textarea }

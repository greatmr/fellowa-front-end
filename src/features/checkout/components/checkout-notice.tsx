import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

/**
 * The centred notice of the checkout's two empty states (presentation
 * `CheckoutView` :90-126 @ cfc9734): icon tile, title, body, one button.
 */
export function CheckoutNotice({
  icon,
  tileClassName,
  title,
  body,
  href,
  action,
  variant,
}: {
  icon: ReactNode
  tileClassName: string
  title: string
  body: string
  href: React.ComponentProps<typeof Link>['href']
  action: string
  variant: 'default' | 'outline'
}) {
  return (
    <div className="mx-auto max-w-lg px-5 py-16 text-center">
      <div
        className={cn(
          'mx-auto flex size-14 items-center justify-center rounded-md',
          tileClassName
        )}
      >
        {icon}
      </div>
      <h2 className="mt-4 text-subtitle font-bold text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-label leading-6 text-muted-foreground">
        {body}
      </p>
      <Button asChild variant={variant} className="mt-5">
        <Link href={href}>{action}</Link>
      </Button>
    </div>
  )
}

'use client'

import { RocketIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { usePublishPage } from '@/features/dashboard/components/publish-page-provider'

/**
 * The publish button. `blocked` offers it disabled (no username or no tier
 * yet, CP-05); `blockedReason`, when given, says why below it (only the
 * missing username has a message: the tier hint was removed by the owner,
 * 2026-12-06, FE-PAGE-08). The request and its pending state are the shared
 * `PublishPageProvider`'s, so this button and the checklist's publish row
 * never send two requests. The banner shows it as the design's dark button
 * with a rocket (`variant="inverse"`, `withIcon`); the creator page's owner
 * bar as the primary button with its own icon.
 */
export function PublishButton({
  blocked,
  blockedReason = null,
  variant = 'default',
  withIcon = false,
  icon,
  className,
}: {
  blocked: boolean
  blockedReason?: string | null
  variant?: 'default' | 'inverse'
  withIcon?: boolean
  /** Replaces the rocket that `withIcon` adds. */
  icon?: ReactNode
  className?: string
}) {
  const t = useTranslations('panel.dashboard')
  const { publish, pending } = usePublishPage()
  const button = (
    <Button
      size="sm"
      variant={variant}
      disabled={pending || blocked}
      onClick={publish}
      className={className}
    >
      {icon ?? (withIcon ? <RocketIcon aria-hidden /> : null)}
      {t('steps.publish.action')}
    </Button>
  )

  if (!blockedReason) return button
  return (
    <div className="grid justify-items-start gap-1.5">
      {button}
      <p className="text-label text-muted-foreground">{blockedReason}</p>
    </div>
  )
}

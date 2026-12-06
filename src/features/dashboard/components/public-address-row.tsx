'use client'

import { CopyIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { cn } from '@/lib/utils'

/**
 * The page's address with a copy button, inside the welcome card
 * (presentation `DashboardView` :427-445 @ af4966f): the username link
 * `fellowa.ir/<alias>` (FQ-37, FE-PAGE-04), shown left to right. Copying is
 * held back until the page is published, because an unpublished page answers
 * 404 to everyone else (FQ-29 default; the owner kept the creator page's copy
 * link hidden on a draft page, FE-PAGE-08).
 */
export function PublicAddressRow({
  display,
  url,
  isPublished,
  className,
}: {
  /** Host and path for reading (`fellowa.ir/sara`). */
  display: string
  /** Absolute; `null` when the app origin is not configured. */
  url: string | null
  isPublished: boolean
  className?: string
}) {
  const t = useTranslations('panel.dashboard.address')
  const canCopy = isPublished && url !== null

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      toast.success(t('copied'))
    } catch {
      toast.error(t('copyFailed'))
    }
  }

  return (
    <section
      aria-label={t('label')}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-tile border border-ink-900/8 bg-ink-50/80 p-3 dark:border-white/8 dark:bg-ink-800/60',
        className
      )}
    >
      <bdi
        dir="ltr"
        className="min-w-0 text-body font-semibold break-all text-primary dark:text-brand-400"
      >
        {display}
      </bdi>
      <button
        type="button"
        disabled={!canCopy}
        onClick={() => void copy()}
        className="flex items-center gap-1.5 rounded-md border border-ink-900/10 bg-card px-3 py-1.5 text-label font-semibold text-ink-700 transition-colors outline-none hover:bg-ink-50 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-ink-700 dark:text-ink-200"
      >
        <CopyIcon aria-hidden className="size-3.5" />
        <span>{t('copy')}</span>
      </button>
    </section>
  )
}

import { useTranslations } from 'next-intl'

import { LogoMark, WordmarkFa } from '@/components/brand/fellowa-logo'
import { cn } from '@/lib/utils'

/**
 * Fellowa mark + Persian wordmark (presentation `Sidebar` @ a20b536: mark
 * 26px, wordmark 22px; mobile `Header`: 22px and 18px). `compact` is the
 * header size. In the collapsed rail only the mark remains, at 22px. The
 * wordmark is the official «فلووا» vector, so the accessible name is a
 * screen-reader label.
 */
export function Logo({
  className,
  compact = false,
}: {
  className?: string
  /** Header size: mark 22px, wordmark 18px. */
  compact?: boolean
}) {
  const t = useTranslations('panel')

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark
        className={cn(
          compact ? 'h-5.5' : 'h-6.5',
          'w-auto group-data-[collapsed=true]/sidebar:h-5.5'
        )}
      />
      <WordmarkFa
        className={cn(
          compact ? 'h-4.5' : 'h-5.5',
          'w-auto group-data-[collapsed=true]/sidebar:hidden'
        )}
      />
      <span className="sr-only">{t('label')}</span>
    </span>
  )
}

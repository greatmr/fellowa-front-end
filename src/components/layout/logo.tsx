import { useTranslations } from 'next-intl'

import { LogoMark, WordmarkFa } from '@/components/brand/fellowa-logo'
import { cn } from '@/lib/utils'

/**
 * The superseded two-circle glyph, kept only for the auth headings until
 * FE-BRAND-04 replaces them with the official mark.
 */
export function LogoGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <circle cx="9" cy="9" r="5" fill="currentColor" fillOpacity=".95" />
      <circle cx="15.5" cy="15" r="5" fill="currentColor" fillOpacity=".55" />
    </svg>
  )
}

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
  /** Kept for the public and auth call sites until FE-BRAND-03/04. */
  variant?: 'default' | 'auth' | 'public'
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

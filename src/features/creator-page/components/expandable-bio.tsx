'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { cn } from '@/lib/utils'

/** Characters shown before «read more» (presentation :585-587 @ af4966f). */
const BIO_PREVIEW_LENGTH = 130

/**
 * The bio under the page name, cut to its first 130 characters with
 * «read more» / «show less» (presentation `CreatorProfileView` :930-951 @
 * af4966f). Counted in code points, so a cut never splits an emoji or a
 * surrogate pair. The whole bio is public; the cut is display only.
 */
export function ExpandableBio({
  bio,
  className,
}: {
  bio: string
  className?: string
}) {
  const t = useTranslations('creatorPage')
  const [expanded, setExpanded] = useState(false)
  const chars = Array.from(bio)
  const truncatable = chars.length > BIO_PREVIEW_LENGTH
  const shown =
    truncatable && !expanded
      ? `${chars.slice(0, BIO_PREVIEW_LENGTH).join('').trim()}…`
      : bio

  return (
    <p dir="auto" className={cn('whitespace-pre-line', className)}>
      {shown}
      {truncatable ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="ms-1.5 rounded-sm font-semibold text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          {expanded ? t('bioLess') : t('bioMore')}
        </button>
      ) : null}
    </p>
  )
}

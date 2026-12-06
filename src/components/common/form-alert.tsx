import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

/** What a failed form submit shows: a translated message and, optionally, what the API said. */
export type FormFailure = { message: string; detail: string | null }

/**
 * A form's submit error: the translated message, then the API's own words
 * (`apiErrorDetail`) on a muted line, so a failure the copy does not cover
 * (a 500, a refused origin, an unreadable answer) still says what happened.
 */
export function FormAlert({
  failure,
  className,
}: {
  failure: FormFailure
  className?: string
}) {
  const t = useTranslations('common')
  return (
    <div role="alert" className={cn('grid gap-0.5', className)}>
      <p className="text-label text-destructive">{failure.message}</p>
      {failure.detail ? (
        <p
          dir="auto"
          className="text-caption break-words text-muted-foreground"
        >
          {t('errorDetail', { detail: failure.detail })}
        </p>
      ) : null}
    </div>
  )
}

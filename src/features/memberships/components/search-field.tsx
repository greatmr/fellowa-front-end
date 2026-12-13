'use client'

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { SearchIcon } from '@/components/icons/app-icons'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/** The design's compact search box with its clear button. */
export function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}) {
  const t = useTranslations('memberships.search')
  return (
    <div className={cn('relative', className)}>
      <SearchIcon className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-ink-400" />
      <Input
        type="text"
        inputSize="sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        className="ps-9.5 pe-9"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('clear')}
          className="absolute inset-y-0 end-3 my-auto flex size-5 cursor-pointer items-center justify-center rounded-sm text-ink-400 hover:bg-ink-900/5 hover:text-ink-700 dark:hover:bg-white/10"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}

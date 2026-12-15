'use client'

import { useId, useState, type ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'

import { useSidebarRailCollapsed } from '@/components/layout/sidebar-rail'
import { cn } from '@/lib/utils'

/**
 * Animated category disclosure (300ms on the smooth curve, presentation
 * Sidebar @ d843c3b); the desktop icon rail always shows its icons.
 */
export function NavGroup({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(true)
  const collapsed = useSidebarRailCollapsed()
  const expanded = collapsed || open
  const contentId = useId()

  return (
    <div className="mb-2.5 group-data-[collapsed=true]/sidebar:mb-1.5">
      {/* Icon rail: a short rule between sections (Sidebar:689-694 @ 4de7f73). */}
      <div
        className="mx-auto mt-3.5 mb-2 hidden w-9 border-t border-ink-900/12 group-data-[collapsed=true]/sidebar:block dark:border-white/12"
        role="separator"
      />
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setOpen((value) => !value)}
        className="group/disclosure flex w-full items-center justify-between rounded-sm px-3 py-1.5 text-start text-label font-semibold text-ink-500 transition-[color,transform] outline-none group-data-[collapsed=true]/sidebar:hidden hover:text-ink-900 focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.99] dark:text-ink-300 dark:hover:text-white"
      >
        <span className="truncate">{label}</span>
        <ChevronDownIcon
          className={cn(
            'size-4 shrink-0 text-ink-400 transition-transform duration-300 ease-smooth group-hover/disclosure:text-ink-700 motion-reduce:transition-none dark:group-hover/disclosure:text-white',
            expanded && 'rotate-180'
          )}
          aria-hidden
        />
      </button>
      <div
        id={contentId}
        inert={!expanded}
        className={cn(
          'grid transition-[grid-template-rows,opacity,translate] duration-300 ease-smooth motion-reduce:transition-none',
          expanded
            ? 'translate-y-0 grid-rows-[1fr] opacity-100'
            : '-translate-y-1 grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="min-h-0 overflow-hidden">{children}</div>
      </div>
    </div>
  )
}

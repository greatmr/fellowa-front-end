'use client'

import { type ReactNode, useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

/** The studio shell's app header height (`h-14`), in px for the observer. */
const SHELL_HEADER_PX = 56

/**
 * The sticky scroll header (presentation `CreatorProfileView` :414-535 @
 * d843c3b): a mini identity, the tabs and the actions, shown once the
 * element `watchId` (the cover and identity) has scrolled out of view above
 * the viewport. It slides in, or simply appears under reduced motion. While
 * hidden it is `inert`, so neither focus nor assistive technology reaches a
 * copy of controls that are on screen anyway.
 *
 * `placement`: `viewport` (the public page) pins it across the top of the
 * window. `content` (the own page in the studio shell, FE-PAGE-06) keeps it
 * in the content column instead, as the prototype does (:592-593 @
 * af4966f): sticky under the shell's `h-14` header and below its `z-30`, so
 * it never covers the rail or the header, and bleeding through the page
 * container's gutter. Sticky, not fixed, so the creator template's
 * transform cannot re-anchor it, and zero-height, so showing it moves no
 * content.
 */
export function CreatorStickyHeader({
  watchId,
  identity,
  tabs,
  actions,
  placement = 'viewport',
}: {
  watchId: string
  identity: ReactNode
  tabs: ReactNode
  actions: ReactNode
  placement?: 'viewport' | 'content'
}) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const target = document.getElementById(watchId)
    if (!target || typeof IntersectionObserver === 'undefined') return
    // In the shell the hero passes under the app header (`h-14`, 3.5rem =
    // 56px) before it leaves the window: count that band as out of view.
    const top = placement === 'content' ? SHELL_HEADER_PX : 0
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        setShown(
          !entry.isIntersecting && entry.boundingClientRect.bottom <= top
        )
      },
      { rootMargin: `-${top}px 0px 0px 0px` }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [watchId, placement])

  const bar = (
    <div
      data-state={shown ? 'shown' : 'hidden'}
      inert={!shown}
      aria-hidden={!shown}
      className={cn(
        // Presentation :593: white at 95%, a medium blur, the faintest shadow.
        'border-b bg-card/95 backdrop-blur-md motion-safe:transition-[translate,opacity] motion-safe:duration-300 dark:bg-ink-900/95',
        placement === 'viewport' && 'fixed inset-x-0 top-0 z-40',
        shown
          ? 'translate-y-0 opacity-100 shadow-xs'
          : 'pointer-events-none -translate-y-full opacity-0'
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between gap-3 py-2.5',
          placement === 'viewport'
            ? 'mx-auto max-w-public px-4 sm:px-6'
            : 'px-gutter sm:px-gutter-wide'
        )}
      >
        {identity}
        {tabs}
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
    </div>
  )

  return placement === 'viewport' ? (
    bar
  ) : (
    <div className="sticky top-14 z-20 -mx-gutter h-0 sm:-mx-gutter-wide">
      {bar}
    </div>
  )
}

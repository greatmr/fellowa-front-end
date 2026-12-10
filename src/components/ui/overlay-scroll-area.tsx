'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

/** Track margins, minimum thumb and idle delay (presentation values). */
const TRACK_INSET = 6
const MIN_THUMB = 22
const MAX_THUMB_SHARE = 0.75
const IDLE_MS = 850

type Thumb = { visible: boolean; top: number; height: number }

/**
 * A scroll container that reserves no space for a scrollbar and shows a 4px
 * indicator on the logical end edge while scrolling, fading out when idle
 * (presentation `ui/OverlayScrollArea` @ cfc9734, FE-FND-13).
 *
 * Cap its height with `className` (`max-h-…`) or by placing it in a flex
 * column with `min-h-0 flex-1`; the viewport shrinks to fit either way.
 * `scrollClassName` styles the content (padding).
 */
function OverlayScrollArea({
  className,
  scrollClassName,
  children,
  ...props
}: React.ComponentProps<'div'> & { scrollClassName?: string }) {
  const viewportRef = React.useRef<HTMLDivElement>(null)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const idleTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const [scrolling, setScrolling] = React.useState(false)
  const [thumb, setThumb] = React.useState<Thumb>({
    visible: false,
    top: TRACK_INSET,
    height: MIN_THUMB,
  })

  const measure = React.useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const { scrollTop, scrollHeight, clientHeight } = viewport
    if (scrollHeight <= clientHeight + 4) {
      setThumb((current) =>
        current.visible ? { ...current, visible: false } : current
      )
      return
    }
    const track = Math.max(20, clientHeight - TRACK_INSET * 2)
    const height = Math.max(
      MIN_THUMB,
      Math.min(track * MAX_THUMB_SHARE, (clientHeight / scrollHeight) * track)
    )
    const maxScroll = scrollHeight - clientHeight
    const ratio = maxScroll > 0 ? scrollTop / maxScroll : 0
    setThumb({
      visible: true,
      top: TRACK_INSET + ratio * (track - height),
      height,
    })
  }, [])

  React.useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    // Fires once on observe, then on every size change of either box.
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    if (contentRef.current) observer.observe(contentRef.current)
    return () => {
      observer.disconnect()
      if (idleTimer.current) clearTimeout(idleTimer.current)
    }
  }, [measure])

  function handleScroll() {
    setScrolling(true)
    measure()
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setScrolling(false), IDLE_MS)
  }

  return (
    <div
      data-slot="overlay-scroll-area"
      className={cn('relative flex min-h-0 flex-col', className)}
      {...props}
    >
      <div
        ref={viewportRef}
        data-slot="overlay-scroll-area-viewport"
        onScroll={handleScroll}
        className="no-scrollbar min-h-0 w-full flex-1 overflow-y-auto overscroll-contain"
      >
        <div ref={contentRef} className={scrollClassName}>
          {children}
        </div>
      </div>
      {thumb.visible ? (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 end-1.5 z-20 w-1 transition-opacity duration-300 ease-out',
            scrolling ? 'opacity-100' : 'opacity-0'
          )}
        >
          <div
            className="absolute inset-x-0 rounded-full bg-brand-600/35 transition-all duration-75 dark:bg-brand-400/40"
            // Runtime geometry of the thumb.
            style={{ top: thumb.top, height: thumb.height }}
          />
        </div>
      ) : null}
    </div>
  )
}

export { OverlayScrollArea }

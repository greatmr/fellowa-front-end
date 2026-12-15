'use client'

import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { useSidebarRailCollapsed } from '@/components/layout/sidebar-rail'

type Position = { top: number; left: number; rtl: boolean }

/**
 * Floating label beside a collapsed-rail icon (presentation Sidebar
 * `IconTooltip` @ 4de7f73). Portalled and fixed, so the rail's scroll area
 * never clips it; it sits on the content side of the rail, 10px from the
 * icon, and shows on hover or keyboard focus, from `lg` only. Nothing is
 * rendered while the rail is expanded.
 */
export function RailTooltip({
  label,
  disabled = false,
  children,
}: {
  label: string
  /** Hide it while the control's own popup is open. */
  disabled?: boolean
  children: ReactNode
}) {
  const collapsed = useSidebarRailCollapsed()
  const trigger = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<Position | null>(null)

  if (!collapsed) return <>{children}</>

  function show() {
    const element = trigger.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const rtl = getComputedStyle(element).direction === 'rtl'
    setPosition({
      top: rect.top + rect.height / 2,
      left: rtl ? rect.left - 10 : rect.right + 10,
      rtl,
    })
  }
  const hide = () => setPosition(null)

  return (
    <div
      ref={trigger}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      className="relative flex shrink-0 items-center justify-center"
    >
      {children}
      {position && !disabled
        ? createPortal(
            <div
              role="tooltip"
              style={{
                position: 'fixed',
                top: position.top,
                left: position.left,
                transform: position.rtl
                  ? 'translate(-100%, -50%)'
                  : 'translate(0, -50%)',
              }}
              className="pointer-events-none z-[99999] hidden animate-in items-center duration-150 zoom-in-95 fade-in lg:flex"
            >
              <div className="relative rounded-md border border-white/10 bg-ink-900 px-3 py-1.5 text-label font-medium whitespace-nowrap text-white shadow-2xl dark:border-ink-900/10 dark:bg-white dark:text-ink-900">
                {label}
                <div
                  className="absolute -start-1 top-1/2 -translate-y-1/2 border-y-4 border-e-4 border-y-transparent border-e-ink-900 dark:border-e-white"
                  aria-hidden
                />
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  )
}

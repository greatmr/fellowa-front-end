'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-react'
import { useSelectedLayoutSegment } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

type RailState = { collapsed: boolean; toggle?: () => void }

const SidebarRailContext = createContext<RailState>({ collapsed: false })

export function useSidebarRailCollapsed() {
  return useContext(SidebarRailContext).collapsed
}

const railBodyId = 'desktop-panel-navigation'

/**
 * Only the desktop rail's disclosure is client-owned; its body stays
 * server-rendered. `collapsedOn` names the route segments, one level below
 * the layout that renders the rail, that open with the rail collapsed
 * (presentation `App.tsx:189-199` @ af4966f: the own page): entering one
 * collapses it, leaving it expands it, and the toggle works in between.
 * The segment comes from the router tree, the same on the server and in the
 * browser, so the first paint is already right (no hydration flip).
 */
export function SidebarRail({
  children,
  collapsedOn = [],
}: {
  children: ReactNode
  collapsedOn?: readonly string[]
}) {
  const segment = useSelectedLayoutSegment()
  const routeCollapsed = segment !== null && collapsedOn.includes(segment)
  const [state, setState] = useState({
    routeCollapsed,
    collapsed: routeCollapsed,
  })
  // Crossing into or out of such a route resets the rail; the adjustment
  // happens during render (React's "storing information from previous
  // renders"), so no expanded frame is painted first.
  let { collapsed } = state
  if (state.routeCollapsed !== routeCollapsed) {
    collapsed = routeCollapsed
    setState({ routeCollapsed, collapsed })
  }
  const toggle = () =>
    setState((current) => ({ ...current, collapsed: !current.collapsed }))

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        'group/sidebar sticky top-0 hidden h-dvh shrink-0 border-e bg-card transition-[width] duration-300 ease-out motion-reduce:transition-none lg:block',
        collapsed ? 'w-sidebar-collapsed' : 'w-sidebar'
      )}
    >
      <SidebarRailContext.Provider value={{ collapsed, toggle }}>
        <div id={railBodyId} className="h-full">
          {children}
        </div>
      </SidebarRailContext.Provider>
    </aside>
  )
}

/**
 * Collapse / expand control beside the logo (presentation Sidebar
 * `PanelRightClose` / `PanelRightOpen`, d843c3b). Renders only inside the
 * desktop rail; the mobile drawer has no icon mode.
 */
export function SidebarRailToggle() {
  const t = useTranslations('panel')
  const { collapsed, toggle } = useContext(SidebarRailContext)
  if (!toggle) return null
  const Icon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon
  const label = t(collapsed ? 'expandSidebar' : 'collapseSidebar')

  return (
    <button
      type="button"
      aria-label={label}
      title={collapsed ? undefined : label}
      aria-expanded={!collapsed}
      aria-controls={railBodyId}
      onClick={toggle}
      className="flex size-8 items-center justify-center rounded-md text-ink-400 transition-colors outline-none hover:bg-ink-100 hover:text-ink-800 focus-visible:ring-2 focus-visible:ring-ring/50 dark:hover:bg-white/10 dark:hover:text-white"
    >
      <Icon className="size-4 rtl:rotate-180" aria-hidden />
    </button>
  )
}

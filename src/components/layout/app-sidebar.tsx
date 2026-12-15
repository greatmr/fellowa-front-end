import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import { EditPostIcon } from '@/components/icons/app-icons'
import { RailTooltip } from '@/components/layout/rail-tooltip'
import { Logo } from '@/components/layout/logo'
import { SidebarRailToggle } from '@/components/layout/sidebar-rail'
import { NavGroup } from '@/components/layout/nav-group'
import { NavScroll } from '@/components/layout/nav-scroll'
import { appNav, type AppNavItem } from '@/components/layout/app-nav'
import { NavLink } from '@/components/layout/nav-link'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'

/**
 * Sidebar body, shared by the desktop rail and the mobile drawer
 * (presentation Sidebar @ 4de7f73). Group disclosure, links, the scroll
 * indicator and the account menu are client leaves; labels and icons render
 * on the server. `account` is the signed-in account row (SidebarAccount);
 * `ownPageHref` is the creator's own page (`/me`), from the same session.
 */
function NavIcon({ item }: { item: AppNavItem }) {
  const Icon = item.icon
  return <Icon className="size-4.5 text-current" />
}

function NavTrailing({ item }: { item: AppNavItem }) {
  const Icon = item.trailing
  if (!Icon) return null
  return (
    <Icon className="size-3.5 text-ink-400 transition-colors group-hover:text-ink-700 dark:group-hover:text-white" />
  )
}

export function AppSidebar({
  account,
  ownPageHref,
}: {
  account?: ReactNode
  /** The creator's own page (`/me`); its item is left out without it. */
  ownPageHref?: string
}) {
  const t = useTranslations('panel')

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between gap-1 px-3 group-data-[collapsed=true]/sidebar:h-auto group-data-[collapsed=true]/sidebar:flex-col group-data-[collapsed=true]/sidebar:justify-start group-data-[collapsed=true]/sidebar:gap-1.5 group-data-[collapsed=true]/sidebar:pt-3">
        <RailTooltip label={t('home')}>
          <Link
            href="/dashboard"
            className="flex rounded-md px-2 py-1.5 transition-[background-color,transform] outline-none group-data-[collapsed=true]/sidebar:p-1 hover:bg-ink-100 group-data-[collapsed=true]/sidebar:hover:scale-105 group-data-[collapsed=true]/sidebar:hover:bg-transparent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95 dark:hover:bg-white/8"
          >
            <Logo />
          </Link>
        </RailTooltip>
        <RailTooltip label={t('expandSidebar')}>
          <SidebarRailToggle />
        </RailTooltip>
      </div>

      <NavScroll>
        <nav
          aria-label={t('mainNav')}
          className="px-3 pt-1 pb-2 group-data-[collapsed=true]/sidebar:pt-0"
        >
          {/* Icon rail: the rule under the logo and toggle (Sidebar:681-684). */}
          <div
            className="mx-auto mt-3 mb-1.5 hidden w-9 border-t border-ink-900/12 group-data-[collapsed=true]/sidebar:block dark:border-white/12"
            role="separator"
          />
          {appNav.map((section, index) => {
            const links = (
              <ul className="flex flex-col gap-0.5 group-data-[collapsed=true]/sidebar:gap-1.5">
                {section.items.map((item) => {
                  const href = item.href ?? ownPageHref
                  if (!href) return null
                  return (
                    <li key={item.label}>
                      <NavLink
                        href={href}
                        exact={item.exact}
                        icon={<NavIcon item={item} />}
                        trailing={<NavTrailing item={item} />}
                      >
                        {t(`nav.${item.label}`)}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            )

            return section.group ? (
              <NavGroup
                key={section.group}
                label={t(`groups.${section.group}`)}
              >
                {links}
              </NavGroup>
            ) : (
              <div key={index} className="mb-1.5">
                {links}
              </div>
            )
          })}
        </nav>
      </NavScroll>

      <div className="flex shrink-0 flex-col gap-1.5 border-t bg-card p-3 group-data-[collapsed=true]/sidebar:items-center group-data-[collapsed=true]/sidebar:gap-2 group-data-[collapsed=true]/sidebar:px-2">
        <RailTooltip label={t('newPost')}>
          <Button
            asChild
            variant="inverse"
            className="group/cta create-cta w-full font-semibold group-data-[collapsed=true]/sidebar:size-10 group-data-[collapsed=true]/sidebar:px-0"
          >
            <Link href="/posts/new">
              {/* Ambient sweep, and a second sweep on hover (d843c3b). */}
              <span
                className="pointer-events-none absolute inset-y-0 start-0 w-2/3 animate-cta-glint bg-linear-to-r from-transparent via-white/25 to-transparent motion-reduce:hidden dark:via-black/15"
                aria-hidden
              />
              <span
                className="pointer-events-none absolute inset-0 -translate-x-[150%] -skew-x-20 bg-linear-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover/cta:translate-x-[250%] motion-reduce:hidden dark:via-black/15"
                aria-hidden
              />
              <EditPostIcon className="cta-icon size-4.5" />
              <span className="relative transition-transform duration-300 group-hover/cta:translate-x-0.5 group-data-[collapsed=true]/sidebar:sr-only motion-reduce:transition-none">
                {t('newPost')}
              </span>
            </Link>
          </Button>
        </RailTooltip>
        {account}
      </div>
    </div>
  )
}

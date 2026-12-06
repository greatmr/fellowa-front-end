'use client'

import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  MegaphoneIcon,
  MinusIcon,
  PaletteIcon,
  RocketIcon,
  SettingsIcon,
  SquarePenIcon,
  TargetIcon,
  type LucideIcon,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { useDashboardGoal } from '@/features/dashboard/components/dashboard-goal-provider'
import { PublicAddressRow } from '@/features/dashboard/components/public-address-row'
import { usePublishPage } from '@/features/dashboard/components/publish-page-provider'
import {
  deriveSetupSteps,
  publishBlockedBy,
  publishBlockedMessageKey,
} from '@/features/dashboard/lib/setup-steps'
import type {
  SetupFacts,
  SetupStepId,
} from '@/features/dashboard/types/dashboard'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

type Href = ComponentProps<typeof Link>['href']

const STEP_ICONS: Record<SetupStepId, LucideIcon> = {
  basics: SettingsIcon,
  goal: TargetIcon,
  firstPost: SquarePenIcon,
  plans: PaletteIcon,
  publish: RocketIcon,
  promote: MegaphoneIcon,
}

/**
 * Steps whose screen exists link to it. "Basics" (name, photo, bio) goes to
 * the owner's page, where the edit-profile dialog edits them (FE-PAGE-07);
 * settings has none of them. "Goal" opens the goal dialog, "publish" runs
 * the banner's publish action and "promote" copies the page link.
 */
const STEP_HREFS: Partial<Record<SetupStepId, Href>> = {
  basics: '/me',
  firstPost: '/posts/new',
  plans: '/tiers',
}

const ROW_CLASS =
  'group flex w-full items-center justify-between gap-4 rounded-md px-2 py-4 text-start outline-none transition-colors hover:bg-ink-50/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent dark:hover:bg-white/4'

/**
 * The welcome card (CP-04; presentation `DashboardView` :392-516 @ af4966f,
 * FE-STUDIO-05): title with the draft badge, the collapse control, the page's
 * username link (FQ-37) with its copy button, the progress bar and the six
 * steps, each with its icon, title, line and a done tick or an arrow. Every
 * step is derived from backend rows on each visit, the goal step from the
 * shared goal cache. Shown on every visit, as designed. The publish row calls
 * the banner's publish action, so both share one request and one pending
 * state. Must sit inside `PublishPageProvider` and `DashboardGoalProvider`.
 */
export function SetupChecklist({
  facts,
  link,
}: {
  facts: SetupFacts
  /** The username link; `null` before the page has a username. */
  link: { display: string; url: string | null } | null
}) {
  const t = useTranslations('panel.dashboard')
  const format = useFormatter()
  const { publish, pending } = usePublishPage()
  const { visibleGoal, ready: goalReady, openGoalDialog } = useDashboardGoal()
  const [collapsed, setCollapsed] = useState(false)
  const listId = useId()
  const publishReasonId = useId()
  const steps = deriveSetupSteps(facts, visibleGoal !== null)
  const doneCount = steps.filter((step) => step.done).length
  const publishBlocked = publishBlockedBy(facts)
  const blockedKey = publishBlockedMessageKey(publishBlocked)
  const shareUrl = facts.isPublished ? (link?.url ?? null) : null

  async function copyPageLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success(t('steps.promote.copied'))
    } catch {
      toast.error(t('address.copyFailed'))
    }
  }

  return (
    <Card
      role="region"
      className="gap-0 rounded-2xl p-6"
      aria-labelledby="setup-checklist-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <h3
              id="setup-checklist-title"
              className="text-title-sm font-bold text-foreground"
            >
              {t('title')}
            </h3>
            {facts.isPublished ? null : (
              <Badge variant="amber" className="gap-1 rounded-full">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-amber-500"
                />
                {t('draft')}
              </Badge>
            )}
          </div>
          <p className="text-body leading-relaxed text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls={listId}
          aria-label={collapsed ? t('expand') : t('collapse')}
          title={collapsed ? t('expand') : t('collapse')}
          onClick={() => setCollapsed((value) => !value)}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-4"
        >
          {collapsed ? (
            <ChevronDownIcon aria-hidden />
          ) : (
            <MinusIcon aria-hidden />
          )}
        </button>
      </div>

      {link === null ? null : (
        <PublicAddressRow
          display={link.display}
          url={link.url}
          isPublished={facts.isPublished}
          className="mt-4"
        />
      )}

      <div className="mt-4 mb-2">
        <div className="mb-2 flex items-center justify-between text-body-sm font-semibold text-muted-foreground">
          <span>{t('progress', { done: doneCount, total: steps.length })}</span>
          <span>
            {format.number(doneCount / steps.length, { style: 'percent' })}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={t('title')}
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneCount}
          className="h-2 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"
        >
          <div
            className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-500"
            style={{ width: `${(doneCount / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <ol
        id={listId}
        hidden={collapsed}
        className="mt-6 grid divide-y border-t"
      >
        {steps.map((step) => {
          const Icon = STEP_ICONS[step.id]
          const href = STEP_HREFS[step.id]
          const body = (
            <StepBody
              icon={Icon}
              done={step.done}
              label={t(`steps.${step.id}.label`)}
              description={t(`steps.${step.id}.description`)}
              status={step.done ? t('stepDone') : t('stepTodo')}
            />
          )

          if (href) {
            return (
              <li key={step.id} className="-mx-2">
                <Link href={href} className={ROW_CLASS}>
                  {body}
                </Link>
              </li>
            )
          }

          if (step.id === 'goal') {
            return (
              <li key={step.id} className="-mx-2">
                <button
                  type="button"
                  className={ROW_CLASS}
                  disabled={!goalReady}
                  onClick={() => openGoalDialog()}
                >
                  {body}
                </button>
              </li>
            )
          }

          if (step.id === 'publish' && !step.done) {
            return (
              <li key={step.id} className="-mx-2">
                <button
                  type="button"
                  className={ROW_CLASS}
                  disabled={pending || publishBlocked !== null}
                  aria-describedby={blockedKey ? publishReasonId : undefined}
                  onClick={publish}
                >
                  {body}
                </button>
                {blockedKey ? (
                  <p
                    id={publishReasonId}
                    className="ps-12.5 pb-3 text-label text-muted-foreground"
                  >
                    {t(blockedKey)}
                  </p>
                ) : null}
              </li>
            )
          }

          if (step.id === 'promote' && shareUrl) {
            return (
              <li key={step.id} className="-mx-2">
                <button
                  type="button"
                  className={ROW_CLASS}
                  onClick={() => void copyPageLink()}
                >
                  {body}
                </button>
              </li>
            )
          }

          // A published page, or nothing to share yet: no action to take.
          return (
            <li key={step.id} className="-mx-2">
              <div className="flex items-center justify-between gap-4 px-2 py-4">
                {body}
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/** One step: icon, title and line, then the done tick or the arrow. */
function StepBody({
  icon: Icon,
  done,
  label,
  description,
  status,
}: {
  icon: LucideIcon
  done: boolean
  label: string
  description: string
  /** For assistive technology: done or still to do. */
  status: string
}): ReactNode {
  return (
    <>
      <span className="flex min-w-0 flex-1 items-start gap-3.5">
        <span
          aria-hidden
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center text-ink-700 dark:text-ink-300"
        >
          <Icon className="size-5" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block text-body font-semibold transition-colors',
              done ? 'text-ink-600 dark:text-ink-300' : 'text-foreground'
            )}
          >
            {label}
            <span className="sr-only"> — {status}</span>
          </span>
          <span className="mt-2 block text-label leading-relaxed text-muted-foreground">
            {description}
          </span>
        </span>
      </span>
      <span aria-hidden className="ms-3 shrink-0">
        {done ? (
          <span className="flex size-8 items-center justify-center rounded-full bg-money-50 text-money-600 transition-transform group-hover:scale-105 dark:bg-money-500/15 dark:text-money-400">
            <CheckIcon className="size-4" strokeWidth={2.5} />
          </span>
        ) : (
          <span className="flex size-8 items-center justify-center rounded-full border border-ink-900/15 text-ink-500 transition-all group-hover:scale-105 group-hover:border-ink-900/30 group-hover:text-ink-900 dark:border-white/15 dark:text-ink-400 dark:group-hover:border-white/30 dark:group-hover:text-white">
            <ChevronRightIcon className="size-4 rtl:rotate-180" />
          </span>
        )}
      </span>
    </>
  )
}

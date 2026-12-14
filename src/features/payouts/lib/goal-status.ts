import type { CreatorGoalStatus } from '@/features/creator-page'

/** The design's badge tone per status (`PayoutsView.tsx:187-221` @ `4de7f73`). */
export const GOAL_STATUS_BADGE = {
  active: 'brand',
  completed: 'money',
  ended: 'neutral',
  canceled: 'red',
  paused: 'amber',
} as const satisfies Record<CreatorGoalStatus, string>

/** The table's progress-bar colour per status (`:2713-2722`). */
export const GOAL_STATUS_BAR: Record<CreatorGoalStatus, string> = {
  active: 'bg-brand-600 dark:bg-brand-400',
  completed: 'bg-money-500 dark:bg-money-400',
  ended: 'bg-ink-400 dark:bg-ink-500',
  canceled: 'bg-red-400/80 dark:bg-red-500/70',
  paused: 'bg-amber-500 dark:bg-amber-400',
}

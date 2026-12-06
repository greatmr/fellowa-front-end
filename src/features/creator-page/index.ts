/** Public surface other features may use. */
export { CopyLinkButton } from '@/features/creator-page/components/copy-link-button'
export {
  GoalDialog,
  type GoalIdea,
} from '@/features/creator-page/components/goal-dialog'
export { useOwnGoalQuery } from '@/features/creator-page/api/goal-hooks'
export {
  type GoalImagePreset,
  GOAL_PRESET_HEIGHT,
  GOAL_PRESET_WIDTH,
} from '@/features/creator-page/lib/goal-presets'
export { goalProgressPercent } from '@/features/creator-page/schemas/goal'
export type { CreatorGoal } from '@/features/creator-page/types/creator-page'

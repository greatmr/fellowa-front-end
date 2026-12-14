/** Public surface other features may use. */
export { CopyLinkButton } from '@/features/creator-page/components/copy-link-button'
export { GoalDialog } from '@/features/creator-page/components/goal-dialog'
export {
  useGoalStatusMutation,
  useGoalsListQuery,
  useGoalsSummaryQuery,
  useOwnGoalQuery,
} from '@/features/creator-page/api/goal-hooks'
export {
  GOALS_QUERY_MAX,
  goalProgressPercent,
} from '@/features/creator-page/schemas/goal'
export {
  GOAL_STATUSES,
  type CreatorGoal,
  type CreatorGoalStatus,
  type GoalsSummary,
} from '@/features/creator-page/types/creator-page'

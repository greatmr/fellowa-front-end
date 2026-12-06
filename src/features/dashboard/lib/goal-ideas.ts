import type { GoalImagePreset } from '@/features/creator-page'

/**
 * The empty goal card's quick-start ideas (presentation `DashboardView`
 * :694-737 @ af4966f), in the design's order. Each prefills the goal dialog
 * with its title and description (`panel.dashboard.goal.ideas.<id>`) and the
 * goal image preset of the same subject, which ships with the front-end
 * (FE-PAGE-08). The prototype's category per idea has no contract (FQ-40).
 */
export const GOAL_IDEAS = [
  { id: 'mic', emoji: '🎙️', image: 'mic' },
  { id: 'monitor', emoji: '🖥️', image: 'monitor' },
  { id: 'camera', emoji: '📹', image: 'camera' },
] as const satisfies readonly {
  id: string
  emoji: string
  image: GoalImagePreset
}[]

export type GoalIdeaId = (typeof GOAL_IDEAS)[number]['id']

import type { AudienceMember } from '@/features/audience/types/audience'

/**
 * Whether `POST /subscription/block` would take this person: someone who
 * follows or holds a current membership (Q-25). The back-end decides; this
 * only keeps the UI from offering an action it would refuse with 404
 * `SUB_FOLLOW_NOT_FOUND` (a lapsed member who no longer follows, FQ-46 (b)).
 */
export function canBlock(row: AudienceMember): boolean {
  return (
    !row.blocked &&
    (row.following || row.status === 'active' || row.status === 'cancelled')
  )
}

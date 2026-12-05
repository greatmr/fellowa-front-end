import 'server-only'

import { getSession, readOptionalSessionToken } from '@/features/auth/server'
import { creatorIdSchema } from '@/features/creator-page/schemas/creator-page'

/**
 * Whether the signed-in viewer is opening their own page by id (FE-PAGE-04,
 * FQ-37): `/creators/<own id>` then goes to `/me`. The cookie's unverified
 * hint only decides whether to ask: a request is made only when it names
 * this page, and the answer is the validated session's own id (a fresh
 * owner-profile read). Anonymous and other viewers, a session that cannot be
 * checked, or an id that is not canonical, are not the owner.
 */
export async function viewsOwnPage(rawId: string): Promise<boolean> {
  const id = creatorIdSchema.safeParse(rawId)
  if (!id.success) return false
  const hint = await readOptionalSessionToken().catch(() => null)
  if (hint?.userId !== id.data) return false
  const session = await getSession().catch(() => null)
  return session?.user.id === id.data
}

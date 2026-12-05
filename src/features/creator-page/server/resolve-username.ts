import 'server-only'

import { getSession, readOptionalSessionToken } from '@/features/auth/server'
import { getCreatorByAlias } from '@/features/creator-page/api/creator-page-api'
import { isReservedUsername } from '@/features/creator-page/lib/reserved-usernames'
import { usernameSegmentSchema } from '@/features/creator-page/schemas/creator-page'
import { ApiError } from '@/lib/api/errors'

export type UsernameTarget =
  /** The signed-in owner's own username, published or not. */
  | { kind: 'own' }
  /** A published page, read at `/creators/:id`. */
  | { kind: 'page'; id: number }
  | { kind: 'notFound' }

/**
 * Where the username link `/<username>` goes (FE-PAGE-04, FQ-37). A segment
 * outside the username format or a reserved name is not found without a
 * request. The signed-in owner's own username (any letter case) goes to
 * `/me` before any lookup, so an unpublished page works too; the session is
 * validated only when the cookie holds one. Otherwise BE-LAND-11 resolves
 * it; its 404 is not found, and any other failure reaches the error boundary.
 */
export async function resolveUsername(raw: string): Promise<UsernameTarget> {
  const name = usernameSegmentSchema.safeParse(raw)
  if (!name.success || isReservedUsername(name.data)) {
    return { kind: 'notFound' }
  }
  const hint = await readOptionalSessionToken().catch(() => null)
  if (hint) {
    const session = await getSession().catch(() => null)
    const own = session?.user.alias?.trim().toLowerCase()
    if (own && own === name.data.toLowerCase()) return { kind: 'own' }
  }
  try {
    const { id } = await getCreatorByAlias(name.data)
    return { kind: 'page', id }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { kind: 'notFound' }
    }
    throw error
  }
}

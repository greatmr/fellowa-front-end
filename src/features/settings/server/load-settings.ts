import 'server-only'

import { reusableDisplayName, type AuthSession } from '@/features/auth/server'
import { getOwnCreatorPage } from '@/features/creator-page/api/creator-page-api'
import { getPersonal } from '@/features/settings/api/settings-api'
import type {
  PasswordState,
  PersonalDetails,
} from '@/features/settings/types/settings'

export type SettingsData = {
  viewerId: number
  email: string | null
  /** The username (`alias`, FQ-37); `null` until the account chooses one. */
  alias: string | null
  isVerified: boolean
  personal: PersonalDetails
  password: PasswordState
  /** The page's `showPublicStats`; `null` with no page, or when it could not be read (the card is left out). */
  showPublicStats: boolean | null
}

/** What `/settings` renders for the signed-in account (FE-SET-01). */
export async function loadSettings(
  session: AuthSession
): Promise<SettingsData> {
  const hasPage = Boolean(session.user.alias?.trim())
  const [personal, showPublicStats] = await Promise.all([
    getPersonal(session.token),
    // `GET /landing/me/page` answers 400 without a username: not asked.
    hasPage
      ? getOwnCreatorPage(session.token).then(
          (page) => page.profile.showPublicStats,
          () => null
        )
      : Promise.resolve(null),
  ])
  return {
    viewerId: session.user.id,
    email: session.user.email,
    alias: session.user.alias?.trim() || null,
    isVerified: session.user.isVerified,
    personal,
    showPublicStats,
    // From the session's owner-profile read: no request of its own.
    password: {
      hasPassword: session.user.hasPassword,
      hasDisplayName: reusableDisplayName(session.user.displayName) !== null,
    },
  }
}

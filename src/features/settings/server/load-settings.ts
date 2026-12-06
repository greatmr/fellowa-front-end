import 'server-only'

import { reusableDisplayName, type AuthSession } from '@/features/auth/server'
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
}

/** What `/settings` renders for the signed-in account (FE-SET-01). */
export async function loadSettings(
  session: AuthSession
): Promise<SettingsData> {
  const personal = await getPersonal(session.token)
  return {
    viewerId: session.user.id,
    email: session.user.email,
    alias: session.user.alias?.trim() || null,
    isVerified: session.user.isVerified,
    personal,
    // From the session's owner-profile read: no request of its own.
    password: {
      hasPassword: session.user.hasPassword,
      hasDisplayName: reusableDisplayName(session.user.displayName) !== null,
    },
  }
}

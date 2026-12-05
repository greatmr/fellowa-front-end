export type AuthErrorCode =
  | 'invalidCredentials'
  | 'emailTaken'
  | 'rateLimited'
  | 'network'
  | 'unavailable'
  | 'invalidResponse'
  | 'expiredSession'
  | 'invalidCode'
  | 'tooManyAttempts'
  | 'resendCooldown'
  | 'invalidResetToken'
  | 'invalidRequest'
  | 'unexpected'
  | 'phoneInvalid'
  | 'phoneTaken'
  | 'codeInvalid'
  | 'codeExpired'
  | 'codeRateLimited'
  | 'codeLocked'
  | 'smsUnavailable'
  | 'passwordAlreadySet'

export type AuthFieldError =
  'email' | 'passwordRequired' | 'passwordLength' | 'code'

export type AuthActionState =
  { status: 'idle' } | { status: 'error'; error: AuthErrorCode }

export type AuthUser = {
  id: number
  /** `null` for an account made by phone sign-in (BE-AUTH-08). */
  email: string | null
  alias: string | null
  isVerified: boolean
  /**
   * The account's own name (owner-only, Q-63); `null` while it holds the
   * backend's placeholder (no name given yet).
   */
  displayName: string | null
  /** The account has a password (BE-AUTH-10); the hash is never sent. */
  hasPassword: boolean
  /**
   * The page's category (`toSelfProfile`: `null` with no page or none
   * chosen). Optional, and read by nothing since the sign-up category step
   * was retired (FE-AUTH-10); kept as part of the owner profile's shape.
   */
  categoryId?: number | null
  /**
   * The page is published (`toSelfProfile` `isPublish`, owner-only): only
   * then is `/creators/:id` public. Absent reads as unpublished.
   */
  isPublish?: boolean
}

export type AuthValidationMessages = Record<AuthFieldError, string>

/**
 * `POST /auth/phone/lookup` (BE-AUTH-11): what the number opens, with no SMS
 * sent. Same meaning as `request-code`'s fields.
 */
export type PhoneLookup = {
  phone: string
  hasAccount: boolean
  hasPassword: boolean
}

/** `POST /auth/phone/request-code`: a code is on its way. */
export type PhoneCodeSent = PhoneLookup & {
  resendAfterSeconds: number
  expiresInSeconds: number
}

/** A phone sign-in, without the token, which stays in the session cookie. */
export type PhoneSignIn = {
  user: AuthUser
  /** The verified number (`user.phone` of the response), shown once, never stored. */
  phone: string | null
  isNewUser: boolean
  needsProfile: boolean
  hasPassword: boolean
}

/**
 * `POST /auth/google` (BE-AUTH-10), with the token the server keeps in the
 * session cookie. Never sent to the browser.
 */
export type GoogleSignIn = {
  token: string
  isNewUser: boolean
  needsProfile: boolean
  hasPassword: boolean
}

/**
 * `GET /auth/alias/availability` (BE-AUTH-09): whether `PUT /auth/alias` with
 * this input would succeed now. A snapshot, not a reservation.
 */
export type AliasAvailability = {
  /** Normalized when the format is valid; the trimmed input otherwise. */
  alias: string
  available: boolean
  reason: 'too_short' | 'invalid' | 'reserved' | 'taken' | null
  /** Only for `taken`: 0–3 valid, free aliases. */
  suggestions: string[]
}

import 'server-only'

import { cache } from 'react'
import { z } from 'zod'

import type {
  AuthUser,
  CompleteAccountPayload,
  ConfirmPasswordResetPayload,
  CredentialsPayload,
  ForgotPasswordPayload,
  GoogleAuthPayload,
  GoogleSignIn,
  InterestsPayload,
  PhoneCodeRequestPayload,
  PhoneCodeSent,
  PhoneLoginPayload,
  PhoneLookup,
  PhoneLookupPayload,
  PhoneVerifyPayload,
  ResetPasswordPayload,
  SetAliasPayload,
  AliasAvailability,
  VerificationCodePayload,
  VerifyTokenPayload,
} from '@/features/auth/types'
import { apiGet, apiPost, apiPut, withBearer } from '@/lib/api/client'
import { parseEnvelope } from '@/lib/api/envelope'

export class InvalidAuthResponseError extends Error {
  constructor() {
    super('Invalid authentication response')
    this.name = 'InvalidAuthResponseError'
  }
}

const invalid = () => new InvalidAuthResponseError()

const userSchema = z.object({
  id: z.number().int().positive().safe(),
  // `null` for a phone-only account (BE-AUTH-08).
  email: z.string().email().nullable(),
  alias: z.string().nullable(),
  isVerified: z.boolean(),
  // Owner shape only (`toSelfProfile`): `null` for the placeholder name (Q-63).
  displayName: z.string().nullable(),
  // BE-AUTH-10: always present for the owner.
  hasPassword: z.boolean(),
  // `toSelfProfile`: the page's category, `null` with no page or none chosen.
  categoryId: z.number().int().positive().safe().nullable().optional(),
  // `toSelfProfile`: whether the page is published (`false` with no page or
  // an unpublished one, C-16). Left out by an older server: read as unpublished.
  isPublish: z.boolean().optional(),
})
const tokenSchema = z.object({ token: z.string().min(1) })
const messageSchema = z.object({ message: z.string() })
const verifiedTokenSchema = z.object({
  valid: z.literal(true),
  payload: z.object({
    sub: z.number().int().positive().safe(),
    email: z.string().email().nullable(),
    exp: z.number().int().positive().safe(),
  }),
})

const seconds = z.number().int().nonnegative().safe()
const phoneLookupSchema = z.object({
  phone: z.string().regex(/^09\d{9}$/),
  hasAccount: z.boolean(),
  hasPassword: z.boolean(),
}) satisfies z.ZodType<PhoneLookup>
const phoneCodeSentSchema = phoneLookupSchema.extend({
  resendAfterSeconds: seconds,
  expiresInSeconds: seconds,
})
/**
 * Only what the client routes on; the account itself comes from the profile
 * check. `user.phone` is the verified number, for the account step's line.
 */
const phoneSignInSchema = z.object({
  token: z.string().min(1),
  isNewUser: z.boolean(),
  needsProfile: z.boolean(),
  hasPassword: z.boolean(),
  user: z.object({ phone: z.string().nullable() }),
})
const aliasAvailabilitySchema = z.object({
  alias: z.string(),
  available: z.boolean(),
  reason: z.enum(['too_short', 'invalid', 'reserved', 'taken']).nullable(),
  suggestions: z.array(z.string()).max(3),
}) satisfies z.ZodType<AliasAvailability>
/**
 * `POST /auth/google` (BE-AUTH-07, BE-AUTH-10): the token, and what the
 * client routes on. `isNewUser` is `true` only for the call that created the
 * account.
 */
const googleSignInSchema = z.object({
  token: z.string().min(1),
  isNewUser: z.boolean(),
  needsProfile: z.boolean(),
  hasPassword: z.boolean(),
}) satisfies z.ZodType<GoogleSignIn>
const completedAccountSchema = z.object({
  displayName: z.string(),
  hasPassword: z.boolean(),
})
/** BE-USER-08 `UserInterests`: ids only, in `GET /landing/categories` order. */
const interestsSchema = z.object({
  categoryIds: z.array(z.number().int().positive().safe()),
})

export async function submitCredentials(
  mode: 'login' | 'register',
  credentials: CredentialsPayload
): Promise<string> {
  const response = await apiPost<unknown, CredentialsPayload>(
    `/auth/${mode}`,
    credentials
  )
  return parseEnvelope(tokenSchema, response, invalid).token
}

/**
 * `GET /user/:id/profile` as the API answers it, read once per server render:
 * the session gate and the dashboard both need it, and each used to make the
 * call. Keyed by token and id, so a new sign-in never sees another's read. Not
 * used after a mutation — `fetchOwnProfile` stays the fresh read for that.
 */
export const readOwnProfileOnce = cache(
  (token: string, userId: number): Promise<unknown> =>
    apiGet<unknown>(`/user/${userId}/profile`, withBearer(token))
)

function parseOwnProfile(response: unknown, userId: number): AuthUser {
  const user = parseEnvelope(userSchema, response, invalid)
  if (user.id !== userId) throw invalid()
  return user
}

export async function fetchOwnProfile(
  token: string,
  userId: number
): Promise<AuthUser> {
  const response = await apiGet<unknown>(
    `/user/${userId}/profile`,
    withBearer(token)
  )
  return parseOwnProfile(response, userId)
}

/** The session's read: the same parse as `fetchOwnProfile`, shared per render. */
export async function fetchOwnProfileOnce(
  token: string,
  userId: number
): Promise<AuthUser> {
  return parseOwnProfile(await readOwnProfileOnce(token, userId), userId)
}

export async function verifyEmailCode(token: string, code: string) {
  const response = await apiPut<unknown, VerificationCodePayload>(
    '/auth/verify-code',
    { code },
    withBearer(token)
  )
  parseEnvelope(messageSchema, response, invalid)
}

export async function resendEmailCode(token: string) {
  const response = await apiPut<unknown>(
    '/auth/resend-code',
    undefined,
    withBearer(token)
  )
  parseEnvelope(messageSchema, response, invalid)
}

export async function setCreatorAlias(token: string, alias: string) {
  const response = await apiPut<unknown, SetAliasPayload>(
    '/auth/alias',
    { alias },
    withBearer(token)
  )
  parseEnvelope(messageSchema, response, invalid)
}

/** `GET /auth/alias/availability` (BE-AUTH-09), the alias as typed. */
export async function checkAliasAvailability(
  token: string,
  alias: string
): Promise<AliasAvailability> {
  const response = await apiGet<unknown>('/auth/alias/availability', {
    ...withBearer(token),
    params: { alias },
  })
  return parseEnvelope(aliasAvailabilitySchema, response, invalid)
}

export async function requestPasswordReset(email: string) {
  const response = await apiPost<unknown, ForgotPasswordPayload>(
    '/auth/forgot-password',
    { email }
  )
  parseEnvelope(messageSchema, response, invalid)
}

export async function confirmPasswordReset(input: ConfirmPasswordResetPayload) {
  const response = await apiPost<unknown, ConfirmPasswordResetPayload>(
    '/auth/reset-password/confirm',
    input
  )
  parseEnvelope(messageSchema, response, invalid)
}

export async function changePassword(
  token: string,
  input: ResetPasswordPayload
) {
  const response = await apiPut<unknown, ResetPasswordPayload>(
    '/auth/reset-password',
    input,
    withBearer(token)
  )
  parseEnvelope(messageSchema, response, invalid)
}

export async function exchangeGoogleCode(
  input: GoogleAuthPayload
): Promise<GoogleSignIn> {
  const response = await apiPost<unknown, GoogleAuthPayload>(
    '/auth/google',
    input
  )
  return parseEnvelope(googleSignInSchema, response, invalid)
}

export async function verifyAuthToken(token: string): Promise<true> {
  const response = await apiPost<unknown, VerifyTokenPayload>(
    '/auth/verify-token',
    { token }
  )
  return parseEnvelope(verifiedTokenSchema, response, invalid).valid
}

/**
 * `POST /auth/phone/lookup` (BE-AUTH-11, FQ-19): whether the number has an
 * account and a password. Sends no SMS and starts no resend wait.
 */
export async function lookupPhone(phone: string): Promise<PhoneLookup> {
  const response = await apiPost<unknown, PhoneLookupPayload>(
    '/auth/phone/lookup',
    { phone }
  )
  return parseEnvelope(phoneLookupSchema, response, invalid)
}

/** `POST /auth/phone/request-code` (BE-AUTH-08). */
export async function requestPhoneCode(phone: string): Promise<PhoneCodeSent> {
  const response = await apiPost<unknown, PhoneCodeRequestPayload>(
    '/auth/phone/request-code',
    { phone }
  )
  return parseEnvelope(phoneCodeSentSchema, response, invalid)
}

/** `POST /auth/phone/verify`: signs in, creating the account the first time. */
export async function verifyPhoneCode(input: PhoneVerifyPayload) {
  const response = await apiPost<unknown, PhoneVerifyPayload>(
    '/auth/phone/verify',
    input
  )
  return parseEnvelope(phoneSignInSchema, response, invalid)
}

/** `POST /auth/phone/login`: a returning account that has set a password. */
export async function loginWithPhonePassword(input: PhoneLoginPayload) {
  const response = await apiPost<unknown, PhoneLoginPayload>(
    '/auth/phone/login',
    input
  )
  return parseEnvelope(phoneSignInSchema, response, invalid)
}

/** `PUT /auth/account`: the display name and, optionally, a first password. */
export async function completeAccount(
  token: string,
  input: CompleteAccountPayload
) {
  const response = await apiPut<unknown, CompleteAccountPayload>(
    '/auth/account',
    input,
    withBearer(token)
  )
  return parseEnvelope(completedAccountSchema, response, invalid)
}

/** `GET /user/interests` (BE-USER-08): the caller's liked category ids. */
export async function fetchInterests(token: string): Promise<number[]> {
  const response = await apiGet<unknown>('/user/interests', withBearer(token))
  return parseEnvelope(interestsSchema, response, invalid).categoryIds
}

/**
 * `PUT /user/interests` (BE-USER-08): replaces the caller's whole set and
 * answers the saved one. An unknown id is 400 `USER_CATEGORY_NOT_FOUND`, and
 * nothing changed.
 */
export async function saveInterests(
  token: string,
  categoryIds: number[]
): Promise<number[]> {
  const response = await apiPut<unknown, InterestsPayload>(
    '/user/interests',
    { categoryIds },
    withBearer(token)
  )
  return parseEnvelope(interestsSchema, response, invalid).categoryIds
}

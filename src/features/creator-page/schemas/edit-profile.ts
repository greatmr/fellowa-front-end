import { z } from 'zod'

import type {
  AboutLinkField,
  AboutPayload,
  CreatorLink,
  CreatorProfile,
} from '@/features/creator-page/types/creator-page'
import { httpUrlOrNull } from '@/lib/url'

/** `UpdateAboutDto.pageName` (BE-USER-07): 2–80 characters once trimmed. */
export const PAGE_NAME_MIN = 2
export const PAGE_NAME_MAX = 80
/** `UpdateAboutDto.aboutText` (BE-USER-10, `ABOUT_TEXT_MAX`). */
export const ABOUT_TEXT_MAX = 2000
/**
 * `bio` has no limit in `UpdateAboutDto` (a `text` column); the action
 * refuses anything this long rather than forward it.
 */
const BIO_ACTION_MAX = 10_000

/** The links the dialog edits, in its order, and the kind each one shows as. */
export const ABOUT_LINK_FIELDS = [
  ['instagramLink', 'instagram'],
  ['youtubeLink', 'youtube'],
  ['twitterLink', 'twitter'],
  ['telegramLink', 'telegram'],
  ['websiteLink', 'website'],
] as const satisfies readonly (readonly [AboutLinkField, CreatorLink['kind']])[]

/** Counted per character, as the backend's length checks count. */
const length = (value: string) => Array.from(value).length

/** As the backend stores it: trimmed, and a blank name clears it (`null`). */
export function normalizePageName(value: string | null): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

/** `null` (clear) or 2–80 characters. */
export function isValidPageName(value: string | null): boolean {
  if (value === null) return true
  const count = length(value)
  return count >= PAGE_NAME_MIN && count <= PAGE_NAME_MAX
}

/** Bio and About text: outer blank lines dropped; blank clears (`null`). */
export function normalizeText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

/**
 * A link as typed: trimmed, blank removes it (`null`), and `https://` added
 * when no scheme was typed (`t.me/dana`).
 */
export function normalizeLink(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
}

/**
 * An absolute http(s) link with a dotted host: the page renders nothing
 * else (`httpUrlOrNull`), and the backend's `IsUrl` refuses a host without a
 * top-level domain.
 */
export function isValidLink(value: string | null): boolean {
  if (value === null) return true
  const url = httpUrlOrNull(value)
  return url !== null && new URL(url).hostname.includes('.')
}

/** The dialog's fields, all as typed. */
export type EditProfileValues = {
  pageName: string
  /** A category id as a string (the select's value), `''` for none. */
  categoryId: string
  bio: string
  aboutText: string
  showPublicStats: boolean
} & Record<AboutLinkField, string>

/** The form, filled from the page as it was rendered. */
export function editProfileValues(profile: CreatorProfile): EditProfileValues {
  const link = (kind: CreatorLink['kind']) =>
    profile.links.find((item) => item.kind === kind)?.url ?? ''
  return {
    pageName: profile.pageName ?? '',
    categoryId: profile.categoryId === null ? '' : String(profile.categoryId),
    bio: profile.bio ?? '',
    aboutText: profile.aboutText ?? '',
    showPublicStats: profile.showPublicStats,
    instagramLink: link('instagram'),
    youtubeLink: link('youtube'),
    twitterLink: link('twitter'),
    telegramLink: link('telegram'),
    websiteLink: link('website'),
  }
}

export type EditProfileMessages = {
  pageNameLength: string
  aboutTextLength: string
  link: string
}

export function createEditProfileSchema(messages: EditProfileMessages) {
  const linkField = z
    .string()
    .refine((v) => isValidLink(normalizeLink(v)), messages.link)
  return z.object({
    pageName: z
      .string()
      .refine(
        (v) => isValidPageName(normalizePageName(v)),
        messages.pageNameLength
      ),
    categoryId: z.string(),
    bio: z.string(),
    aboutText: z
      .string()
      .refine(
        (v) => length(normalizeText(v) ?? '') <= ABOUT_TEXT_MAX,
        messages.aboutTextLength
      ),
    showPublicStats: z.boolean(),
    instagramLink: linkField,
    youtubeLink: linkField,
    twitterLink: linkField,
    telegramLink: linkField,
    websiteLink: linkField,
  })
}

/**
 * What `PUT /user/about` must receive to turn `baseline` into `values`: only
 * the fields whose stored value would change, so an untouched field is never
 * re-sent (FE-PAGE-07). Empty when nothing changed.
 */
export function aboutChanges(
  values: EditProfileValues,
  baseline: EditProfileValues
): AboutPayload {
  const payload: AboutPayload = {}
  const pageName = normalizePageName(values.pageName)
  if (pageName !== normalizePageName(baseline.pageName)) {
    payload.pageName = pageName
  }
  for (const field of ['bio', 'aboutText'] as const) {
    const value = normalizeText(values[field])
    if (value !== normalizeText(baseline[field])) payload[field] = value
  }
  for (const [field] of ABOUT_LINK_FIELDS) {
    const value = normalizeLink(values[field])
    if (value !== normalizeLink(baseline[field])) payload[field] = value
  }
  if (values.showPublicStats !== baseline.showPublicStats) {
    payload.showPublicStats = values.showPublicStats
  }
  return payload
}

/** The category to send with `PUT /user/category`, or `null` for none. */
export function categoryChange(
  values: EditProfileValues,
  baseline: EditProfileValues
): number | null {
  if (values.categoryId === '' || values.categoryId === baseline.categoryId) {
    return null
  }
  const id = Number(values.categoryId)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

// ---- What the server actions accept (they re-check what reaches the API) ---

const nullableLink = z.string().max(2048).nullable().refine(isValidLink)

export const aboutPayloadSchema = z
  .object({
    pageName: z.string().max(1000).nullable().refine(isValidPageName),
    bio: z.string().max(BIO_ACTION_MAX).nullable(),
    aboutText: z
      .string()
      .nullable()
      .refine((v) => v === null || length(v) <= ABOUT_TEXT_MAX),
    instagramLink: nullableLink,
    youtubeLink: nullableLink,
    twitterLink: nullableLink,
    telegramLink: nullableLink,
    websiteLink: nullableLink,
    showPublicStats: z.boolean(),
  })
  .partial()
  .strict()
  .refine((payload) => Object.keys(payload).length > 0)

/** `UpdateCategoryDto.categoryId`: an integer 1–32767. */
export const categoryIdSchema = z.number().int().min(1).max(32767)

/** `ImageType`: `0` avatar, `1` cover. */
export const profileImageTypeSchema = z.union([z.literal(0), z.literal(1)])

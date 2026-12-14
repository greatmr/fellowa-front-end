import { z } from 'zod'

import {
  GOAL_STATUSES,
  type CreatorGoal,
  type GoalPayload,
  type GoalsPage,
  type GoalsSummary,
} from '@/features/creator-page/types/creator-page'
import { parseEnvelope } from '@/lib/api/envelope'
import { httpUrlOrNull } from '@/lib/url'

/** `GET /user/goals` caps `q` at 100 characters. */
export const GOALS_QUERY_MAX = 100
/** `UpdateGoalDto` limits (BE-USER-09, `creator-goal.entity.ts`). */
export const GOAL_TITLE_MAX = 80
export const GOAL_DESCRIPTION_MAX = 500
export const GOAL_AMOUNT_MAX = 2_000_000_000
/**
 * The smallest target `PUT /user/goal` accepts, integer Toman (BE-USER-13,
 * `GOAL_TARGET_MIN` in `creator-goal.entity.ts`; 1 to 99,999 answers 400
 * `USER_GOAL_TARGET_TOO_LOW`). Mirrors the back-end value: change both.
 */
export const GOAL_TARGET_MIN = 100_000
/** The error code `PUT /user/goal` answers for a target under the minimum. */
export const GOAL_TARGET_TOO_LOW_CODE = 'USER_GOAL_TARGET_TOO_LOW'

export class InvalidGoalResponseError extends Error {
  constructor() {
    super('Invalid goal response')
    this.name = 'InvalidGoalResponseError'
  }
}

const invalid = () => new InvalidGoalResponseError()
const amount = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)

const rawGoalSchema = z.object({
  id: z.number().int().positive().safe(),
  title: z.string(),
  description: z.string().nullable(),
  targetAmount: amount.min(1),
  raisedAmount: amount,
  isVisible: z.boolean(),
  // BE-USER-11: absent from an API without M025; anything but an http(s)
  // URL is dropped rather than rendered.
  imageUrl: z.string().nullish().transform(httpUrlOrNull),
  updatedAt: z.string(),
  // BE-USER-14: the lifecycle.
  status: z.enum(GOAL_STATUSES),
  createdAt: z.string(),
  endedAt: z.string().nullable(),
  remainingToman: amount,
})

const count = z.number().int().nonnegative()

const rawGoalsPageSchema = z.object({
  items: z.array(rawGoalSchema),
  page: z.object({
    count,
    total: count,
    next: z.number().int().positive().nullable(),
  }),
})

const rawGoalsSummarySchema = z.object({
  total: count,
  byStatus: z.object({
    active: count,
    completed: count,
    ended: count,
    canceled: count,
    paused: count,
  }),
  raisedTotalToman: amount,
  targetTotalToman: amount,
})

/** `GET /user/goals`. */
export function parseGoalsPage(value: unknown): GoalsPage {
  const raw = parseEnvelope(rawGoalsPageSchema, value, invalid)
  return { items: raw.items, total: raw.page.total, nextPage: raw.page.next }
}

/** `GET /user/goals/summary`. */
export function parseGoalsSummary(value: unknown): GoalsSummary {
  return parseEnvelope(rawGoalsSummarySchema, value, invalid)
}

/**
 * `GET /user/goal`, `GET /landing/creators/:id/goal`, `GET /landing/me/page/goal`
 * (`null` when there is none or it is hidden from visitors) and the goal
 * the goal every `/user/goal` and `/user/goals` write answers.
 */
export function parseGoalOrNull(value: unknown): CreatorGoal | null {
  return parseEnvelope(rawGoalSchema.nullable(), value, invalid)
}

export function parseGoal(value: unknown): CreatorGoal {
  return parseEnvelope(rawGoalSchema, value, invalid)
}

/** The server action's re-check of what reaches the API (`UpdateGoalDto`). */
export const goalPayloadSchema = z.object({
  title: z.string().trim().min(1).max(GOAL_TITLE_MAX),
  description: z
    .string()
    .trim()
    .max(GOAL_DESCRIPTION_MAX)
    .nullable()
    .transform((value) => (value ? value : null)),
  targetAmount: z.number().int().min(1).max(GOAL_AMOUNT_MAX),
  raisedAmount: z.number().int().min(0).max(GOAL_AMOUNT_MAX),
  isVisible: z.boolean(),
})

/** What the goal form holds: amounts as the digits typed. */
export type GoalFormValues = {
  title: string
  description: string
  targetAmount: string
  raisedAmount: string
  isVisible: boolean
}

export type GoalFormMessages = {
  titleRequired: string
  titleLength: string
  descriptionLength: string
  targetRequired: string
  targetTooLow: string
  targetRange: string
  raisedRange: string
}

/** Digits typed in an amount field within `min`–`max`; `''` reads as `empty`. */
function amountField(
  empty: number | null,
  min: number,
  messages: { required?: string; range: string }
) {
  return z
    .string()
    .regex(/^\d*$/, messages.range)
    .refine((value) => value !== '' || empty !== null, {
      message: messages.required ?? messages.range,
    })
    .refine(
      (value) => {
        const number = value === '' ? empty : Number(value)
        return number === null || (number >= min && number <= GOAL_AMOUNT_MAX)
      },
      { message: messages.range }
    )
}

/**
 * Digits typed in the target field: required, at least `GOAL_TARGET_MIN`,
 * at most `GOAL_AMOUNT_MAX` (comparisons only, no arithmetic).
 */
function targetField(messages: GoalFormMessages) {
  return z
    .string()
    .regex(/^\d*$/, messages.targetRange)
    .refine((value) => value !== '', { message: messages.targetRequired })
    .refine((value) => value === '' || Number(value) >= GOAL_TARGET_MIN, {
      message: messages.targetTooLow,
    })
    .refine((value) => value === '' || Number(value) <= GOAL_AMOUNT_MAX, {
      message: messages.targetRange,
    })
}

/**
 * The goal form's schema (`UpdateGoalDto` limits), with its messages
 * translated by the caller. It validates what was typed and keeps its shape
 * (amounts stay digit strings); `goalPayloadFromForm` then builds the
 * `PUT /user/goal` body.
 */
export function createGoalFormSchema(messages: GoalFormMessages) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(1, messages.titleRequired)
      .max(GOAL_TITLE_MAX, messages.titleLength),
    description: z
      .string()
      .trim()
      .max(GOAL_DESCRIPTION_MAX, messages.descriptionLength),
    targetAmount: targetField(messages),
    raisedAmount: amountField(0, 0, { range: messages.raisedRange }),
    isVisible: z.boolean(),
  })
}

/**
 * The `PUT /user/goal` body from validated form values: amounts read from
 * their digits (an empty raised amount is 0), an empty description `null`.
 * Reads, computes nothing.
 */
export function goalPayloadFromForm(values: GoalFormValues): GoalPayload {
  const description = values.description.trim()
  return {
    title: values.title.trim(),
    description: description || null,
    targetAmount: Number(values.targetAmount),
    raisedAmount: values.raisedAmount === '' ? 0 : Number(values.raisedAmount),
    isVisible: values.isVisible,
  }
}

/** The form's starting values: the goal being edited, or an empty one. */
export function goalFormValues(goal: CreatorGoal | null): GoalFormValues {
  return {
    title: goal?.title ?? '',
    description: goal?.description ?? '',
    targetAmount: goal ? String(goal.targetAmount) : '',
    raisedAmount: goal ? String(goal.raisedAmount) : '',
    isVisible: goal?.isVisible ?? true,
  }
}

/**
 * How full the progress bar is, 0–100: presentation only, never money. A
 * raised amount past the target fills it.
 */
export function goalProgressPercent(goal: {
  targetAmount: number
  raisedAmount: number
}): number {
  if (goal.targetAmount <= 0) return 0
  const percent = Math.round((goal.raisedAmount / goal.targetAmount) * 100)
  return Math.min(100, Math.max(0, percent))
}

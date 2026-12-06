import { z } from 'zod'

import type {
  CreatorGoal,
  GoalPayload,
} from '@/features/creator-page/types/creator-page'
import { parseEnvelope } from '@/lib/api/envelope'
import { httpUrlOrNull } from '@/lib/url'

/** `UpdateGoalDto` limits (BE-USER-09, `creator-goal.entity.ts`). */
export const GOAL_TITLE_MAX = 80
export const GOAL_DESCRIPTION_MAX = 500
export const GOAL_AMOUNT_MAX = 2_000_000_000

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
})

/**
 * `GET /user/goal`, `GET /landing/creators/:id/goal`, `GET /landing/me/page/goal`
 * (`null` when there is none or it is hidden from visitors) and the goal
 * `PUT /user/goal` and `POST`/`DELETE /user/goal/image` answer.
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
    targetAmount: amountField(null, 1, {
      required: messages.targetRequired,
      range: messages.targetRange,
    }),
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

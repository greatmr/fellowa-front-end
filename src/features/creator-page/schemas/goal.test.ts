import { describe, expect, it } from 'vitest'

import {
  GOAL_AMOUNT_MAX,
  InvalidGoalResponseError,
  createGoalFormSchema,
  goalFormValues,
  goalPayloadFromForm,
  goalPayloadSchema,
  goalProgressPercent,
  parseGoalOrNull,
  type GoalFormValues,
} from './goal'

const messages = {
  titleRequired: 'titleRequired',
  titleLength: 'titleLength',
  descriptionLength: 'descriptionLength',
  targetRequired: 'targetRequired',
  targetTooLow: 'targetTooLow',
  targetRange: 'targetRange',
  raisedRange: 'raisedRange',
}
const schema = createGoalFormSchema(messages)

const valid: GoalFormValues = {
  title: 'New microphone',
  description: '',
  targetAmount: '5000000',
  raisedAmount: '',
  isVisible: true,
}

const rawGoal = {
  id: 3,
  title: 'New microphone',
  description: null,
  targetAmount: 5_000_000,
  raisedAmount: 1_250_000,
  isVisible: false,
  imageUrl: null,
  updatedAt: '2026-12-05T10:00:00.000Z',
}

function firstMessage(values: GoalFormValues, path: keyof GoalFormValues) {
  const result = schema.safeParse(values)
  if (result.success) return null
  return result.error.issues.find((issue) => issue.path[0] === path)?.message
}

describe('goal form schema (UpdateGoalDto limits, FE-PAGE-05)', () => {
  it('accepts a goal with an empty raised amount and description', () => {
    expect(schema.safeParse(valid).success).toBe(true)
  })

  it('needs a title of 1–80 characters after trimming', () => {
    expect(firstMessage({ ...valid, title: '   ' }, 'title')).toBe(
      'titleRequired'
    )
    expect(firstMessage({ ...valid, title: 'a'.repeat(81) }, 'title')).toBe(
      'titleLength'
    )
    expect(firstMessage({ ...valid, title: 'a'.repeat(80) }, 'title')).toBe(
      undefined
    )
  })

  it('caps the description at 500 characters', () => {
    expect(
      firstMessage({ ...valid, description: 'a'.repeat(501) }, 'description')
    ).toBe('descriptionLength')
  })

  it('needs a target of 1 to 2,000,000,000 Toman', () => {
    expect(firstMessage({ ...valid, targetAmount: '' }, 'targetAmount')).toBe(
      'targetRequired'
    )
    expect(firstMessage({ ...valid, targetAmount: '0' }, 'targetAmount')).toBe(
      'targetRange'
    )
    expect(
      firstMessage(
        { ...valid, targetAmount: String(GOAL_AMOUNT_MAX + 1) },
        'targetAmount'
      )
    ).toBe('targetRange')
    expect(
      firstMessage(
        { ...valid, targetAmount: String(GOAL_AMOUNT_MAX) },
        'targetAmount'
      )
    ).toBe(undefined)
  })

  it('keeps the raised amount within 0 to 2,000,000,000', () => {
    expect(
      firstMessage(
        { ...valid, raisedAmount: String(GOAL_AMOUNT_MAX + 1) },
        'raisedAmount'
      )
    ).toBe('raisedRange')
    expect(firstMessage({ ...valid, raisedAmount: '0' }, 'raisedAmount')).toBe(
      undefined
    )
  })

  it('refuses anything but digits in an amount', () => {
    expect(
      firstMessage({ ...valid, targetAmount: '1.5' }, 'targetAmount')
    ).toBe('targetRange')
  })
})

describe('goalPayloadFromForm', () => {
  it('reads the digits, trims, and sends an empty description as null', () => {
    expect(
      goalPayloadFromForm({
        ...valid,
        title: '  New microphone  ',
        description: '   ',
      })
    ).toEqual({
      title: 'New microphone',
      description: null,
      targetAmount: 5_000_000,
      raisedAmount: 0,
      isVisible: true,
    })
  })

  it('round-trips an existing goal through the form values', () => {
    const goal = parseGoalOrNull({ data: rawGoal, errors: null })
    if (!goal) throw new Error('expected a goal')
    expect(goalPayloadFromForm(goalFormValues(goal))).toEqual({
      title: 'New microphone',
      description: null,
      targetAmount: 5_000_000,
      raisedAmount: 1_250_000,
      isVisible: false,
    })
  })

  it('starts a new goal visible and empty', () => {
    expect(goalFormValues(null)).toEqual({
      title: '',
      description: '',
      targetAmount: '',
      raisedAmount: '',
      isVisible: true,
    })
  })
})

describe('goalPayloadSchema (the server action re-check)', () => {
  it('maps an empty description to null', () => {
    expect(
      goalPayloadSchema.parse({
        title: ' Mic ',
        description: '  ',
        targetAmount: 10,
        raisedAmount: 0,
        isVisible: true,
      })
    ).toEqual({
      title: 'Mic',
      description: null,
      targetAmount: 10,
      raisedAmount: 0,
      isVisible: true,
    })
  })

  it.each([
    { targetAmount: 0 },
    { targetAmount: 1.5 },
    { raisedAmount: -1 },
    { raisedAmount: GOAL_AMOUNT_MAX + 1 },
    { title: '' },
  ])('refuses %o', (override) => {
    expect(
      goalPayloadSchema.safeParse({
        title: 'Mic',
        description: null,
        targetAmount: 10,
        raisedAmount: 0,
        isVisible: true,
        ...override,
      }).success
    ).toBe(false)
  })
})

describe('goalProgressPercent (display only)', () => {
  it.each([
    [0, 100, 0],
    [25, 100, 25],
    [1, 3, 33],
    [150, 100, 100],
  ])('raised %i of %i fills %i%%', (raisedAmount, targetAmount, percent) => {
    expect(goalProgressPercent({ raisedAmount, targetAmount })).toBe(percent)
  })

  it('is empty for a non-positive target', () => {
    expect(goalProgressPercent({ raisedAmount: 5, targetAmount: 0 })).toBe(0)
  })
})

describe('parseGoalOrNull', () => {
  it('reads a goal or null from the envelope', () => {
    expect(parseGoalOrNull({ data: rawGoal, errors: null })).toEqual(rawGoal)
    expect(parseGoalOrNull({ data: null, errors: null })).toBeNull()
  })

  it('refuses a goal without a target', () => {
    expect(() =>
      parseGoalOrNull({ data: { ...rawGoal, targetAmount: 0 }, errors: null })
    ).toThrow(InvalidGoalResponseError)
  })

  it('reads the image URL (BE-USER-11), dropping anything but http(s)', () => {
    const read = (imageUrl: unknown) =>
      parseGoalOrNull({ data: { ...rawGoal, imageUrl }, errors: null })
        ?.imageUrl
    expect(read('https://cdn.fellowa.test/user_file/image/goal/1.jpg')).toBe(
      'https://cdn.fellowa.test/user_file/image/goal/1.jpg'
    )
    expect(read(null)).toBeNull()
    expect(read('javascript:alert(1)')).toBeNull()
    expect(read('user_file/image/goal/1.jpg')).toBeNull()
  })

  it('reads a goal from an API without the image field as having none', () => {
    const withoutImage: Partial<typeof rawGoal> = { ...rawGoal }
    delete withoutImage.imageUrl
    expect(
      parseGoalOrNull({ data: withoutImage, errors: null })?.imageUrl
    ).toBeNull()
  })
})

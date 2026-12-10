import type {
  AudienceSource,
  AudienceStatus,
} from '@/features/audience/types/audience'

/**
 * The relationship tab's filters, each one query parameter of
 * `GET /subscription/audience`. The API takes one value per parameter, so
 * the chips and the filter dialog edit this one state rather than two that
 * would combine.
 */
export type FilterValues = {
  source?: AudienceSource
  status?: AudienceStatus
  tierId?: number | 'none'
  newThisMonth: boolean
}

export const NO_FILTERS: FilterValues = { newThisMonth: false }

/**
 * The design's quick chips (`AudienceView.tsx:2283-2291`), in its order,
 * mapped to the API. «پرداخت ناموفق» is not here: a failed checkout is not a
 * membership (FQ-45 (c)).
 */
export const CHIPS = [
  'all',
  'paid',
  'free',
  'active',
  'cancelled',
  'newThisMonth',
] as const
export type Chip = (typeof CHIPS)[number]

type ChipPreset = Pick<FilterValues, 'source' | 'status' | 'newThisMonth'>

const CHIP_PRESETS: Record<Chip, ChipPreset> = {
  all: { newThisMonth: false },
  paid: { source: 'paid', newThisMonth: false },
  free: { source: 'free', newThisMonth: false },
  active: { status: 'active', newThisMonth: false },
  cancelled: { status: 'cancelled', newThisMonth: false },
  newThisMonth: { newThisMonth: true },
}

/** A chip sets source, status and "new this month"; the tier stays. */
export function applyChip(values: FilterValues, chip: Chip): FilterValues {
  return { tierId: values.tierId, ...CHIP_PRESETS[chip] }
}

/** The chip these values are exactly, if any. */
export function activeChip(values: FilterValues): Chip | null {
  return (
    CHIPS.find((chip) => {
      const preset = CHIP_PRESETS[chip]
      return (
        preset.source === values.source &&
        preset.status === values.status &&
        preset.newThisMonth === values.newThisMonth
      )
    }) ?? null
  )
}

/** How many filters are set, for the «فیلترها» button's count. */
export function filterCount(values: FilterValues): number {
  return [
    values.source !== undefined,
    values.status !== undefined,
    values.tierId !== undefined,
    values.newThisMonth,
  ].filter(Boolean).length
}

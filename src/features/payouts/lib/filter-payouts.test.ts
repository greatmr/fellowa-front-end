import { describe, expect, it } from 'vitest'

import type { Payout } from '@/features/payouts/types/payouts'

import { filterPayouts } from './filter-payouts'

const rows: Payout[] = [
  {
    id: 12,
    status: 'paid',
    amountToman: 900_000,
    requestedAt: '2026-11-01T08:00:00.000Z',
    bankReference: 'PAYA-77810',
    shebaLast4: '4411',
  },
  {
    id: 15,
    status: 'requested',
    amountToman: 600_000,
    requestedAt: '2026-12-01T08:00:00.000Z',
    bankReference: null,
    shebaLast4: '9023',
  },
]

describe('filterPayouts', () => {
  it('keeps everything with no query and no status', () => {
    expect(filterPayouts(rows, '', 'all')).toEqual(rows)
  })

  it('matches the id (with or without #), the last four digits or the bank reference', () => {
    expect(filterPayouts(rows, '#15', 'all').map((r) => r.id)).toEqual([15])
    expect(filterPayouts(rows, '4411', 'all').map((r) => r.id)).toEqual([12])
    expect(filterPayouts(rows, 'paya-778', 'all').map((r) => r.id)).toEqual([
      12,
    ])
  })

  it('reads Persian digits in the query', () => {
    expect(filterPayouts(rows, '۹۰۲۳', 'all').map((r) => r.id)).toEqual([15])
  })

  it('filters by status and keeps the back-end order', () => {
    expect(filterPayouts(rows, '', 'requested').map((r) => r.id)).toEqual([15])
    expect(filterPayouts(rows, '', 'rejected')).toEqual([])
  })
})

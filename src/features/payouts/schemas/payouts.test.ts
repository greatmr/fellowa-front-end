import { describe, expect, it } from 'vitest'

import {
  createPaymentSchema,
  normalizeIban,
  parsePaymentMethod,
  parsePayouts,
  parseWithdrawalStatus,
  toUpdatePaymentPayload,
  updatePaymentPayloadSchema,
} from './payouts'

const schema = createPaymentSchema({
  iban: 'iban',
  holderRequired: 'holder',
  holderLength: 'length',
})

const DIGITS = '062960000000100324200001'

/** `PayoutView` as `toPayoutView` serializes it (dates as ISO strings). */
const payout = {
  id: 7,
  status: 'requested',
  amountToman: 1_250_000,
  requestedAt: '2026-12-10T08:30:00.000Z',
  decidedAt: null,
  paidAt: null,
  bankReference: null,
  shebaLast4: '0001',
  holderName: 'Aida Kiani',
}

describe('the IBAN form', () => {
  it('reads Persian digits, spaces and a lower-case ir as the prototype does', () => {
    expect(normalizeIban(' ir۰۶۲ ۹۶۰۰ ')).toBe('IR0629600')
  })

  it('accepts IR + 24 digits and sends the 24 digits only', () => {
    const values = { iban: `IR${DIGITS}`, holderName: '  Aida Kiani ' }
    expect(schema.safeParse(values).success).toBe(true)
    const payload = toUpdatePaymentPayload(values)
    expect(payload).toEqual({ ibanNumber: DIGITS, holderName: 'Aida Kiani' })
    expect(updatePaymentPayloadSchema.safeParse(payload).success).toBe(true)
  })

  it('refuses an IBAN without IR or with the wrong length', () => {
    expect(schema.safeParse({ iban: DIGITS, holderName: 'A' }).success).toBe(
      false
    )
    expect(
      schema.safeParse({ iban: `IR${DIGITS}1`, holderName: 'A' }).success
    ).toBe(false)
  })

  it('requires a holder name of at most 120 characters', () => {
    const iban = `IR${DIGITS}`
    expect(schema.safeParse({ iban, holderName: '  ' }).success).toBe(false)
    expect(
      schema.safeParse({ iban, holderName: 'x'.repeat(121) }).success
    ).toBe(false)
  })
})

describe('responses', () => {
  it('parses the withdrawal status, open payout included', () => {
    const status = parseWithdrawalStatus({
      data: {
        hasPage: true,
        unavailable: null,
        balance: 0,
        minimumPayoutToman: 500_000,
        holdDays: 7,
        hasPayoutMethod: true,
        openPayout: payout,
        refusal: 'PAYOUTS_OPEN_PAYOUT',
        paidOutTotalToman: 0,
      },
      errors: null,
    })
    expect(status.openPayout?.amountToman).toBe(1_250_000)
    expect(status.refusal).toBe('PAYOUTS_OPEN_PAYOUT')
  })

  it('refuses a status with an unknown refusal or a non-integer amount', () => {
    const base = {
      hasPage: true,
      unavailable: null,
      balance: 0,
      minimumPayoutToman: 500_000,
      holdDays: 7,
      hasPayoutMethod: false,
      openPayout: null,
      refusal: null,
      paidOutTotalToman: 0,
    }
    expect(() =>
      parseWithdrawalStatus({
        data: { ...base, refusal: 'NOPE' },
        errors: null,
      })
    ).toThrow()
    expect(() =>
      parseWithdrawalStatus({ data: { ...base, balance: 1.5 }, errors: null })
    ).toThrow()
  })

  it('parses every payout status, on_hold included', () => {
    const rows = parsePayouts({
      data: ['requested', 'approved', 'rejected', 'paid', 'on_hold'].map(
        (status, i) => ({ ...payout, id: i + 1, status })
      ),
      errors: null,
    })
    expect(rows.map((row) => row.status)).toContain('on_hold')
  })

  it('keeps the masked IBAN as the back-end sent it', () => {
    const method = parsePaymentMethod({
      data: {
        id: 3,
        accountId: 9,
        ibanNumber: '********************0001',
        shebaLast4: '0001',
        holderName: 'Aida Kiani',
        verifiedAt: null,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      errors: null,
    })
    expect(method).toEqual({
      ibanNumber: '********************0001',
      holderName: 'Aida Kiani',
      verifiedAt: null,
    })
  })
})

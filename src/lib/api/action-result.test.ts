import { describe, expect, it } from 'vitest'

import { runApiAction, unwrapApiActionResult } from '@/lib/api/action-result'
import { ApiError } from '@/lib/api/errors'

describe('runApiAction', () => {
  it('wraps a resolved value', async () => {
    expect(await runApiAction(async () => 5)).toEqual({ ok: true, data: 5 })
  })

  it('serializes an ApiError without its message or cause', async () => {
    const result = await runApiAction(async () => {
      throw new ApiError({ message: 'secret', status: 403, code: 'X' })
    })
    expect(result).toEqual({
      ok: false,
      status: 403,
      code: 'X',
      isNetworkError: false,
    })
  })

  it('maps feature errors through mapError and hides unknown ones', async () => {
    class Custom extends Error {}
    const mapped = await runApiAction(
      async () => {
        throw new Custom()
      },
      (error) => (error instanceof Custom ? { code: 'CUSTOM' } : undefined)
    )
    expect(mapped).toEqual({ ok: false, code: 'CUSTOM' })

    expect(
      await runApiAction(async () => {
        throw new Error('boom')
      })
    ).toEqual({ ok: false })
  })

  it('returns the API messages only when the action opts in', async () => {
    const fail = async () => {
      throw new ApiError({
        message: 'relation missing',
        messages: ['relation missing'],
        status: 500,
        code: 'INTERNAL_SERVER_ERROR',
      })
    }
    expect(await runApiAction(fail)).not.toHaveProperty('messages')
    expect(
      await runApiAction(fail, undefined, { exposeMessages: true })
    ).toEqual(expect.objectContaining({ messages: ['relation missing'] }))
  })

  it('carries exposed messages into the thrown ApiError, and invents none', () => {
    expect(() =>
      unwrapApiActionResult({ ok: false, status: 500, messages: ['boom'] })
    ).toThrowError(expect.objectContaining({ messages: ['boom'] }))
    expect(() =>
      unwrapApiActionResult({ ok: false, status: 500 })
    ).toThrowError(expect.objectContaining({ messages: [] }))
  })

  it('round-trips a failure into a thrown ApiError', () => {
    expect(() =>
      unwrapApiActionResult({ ok: false, status: 401, code: 'E' })
    ).toThrowError(expect.objectContaining({ status: 401, code: 'E' }))
  })
})

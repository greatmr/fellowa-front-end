import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/api/errors'

const mocks = vi.hoisted(() => ({
  hint: vi.fn(),
  session: vi.fn(),
  byAlias: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/features/auth/server', () => ({
  readOptionalSessionToken: mocks.hint,
  getSession: mocks.session,
}))
vi.mock('@/features/creator-page/api/creator-page-api', () => ({
  getCreatorByAlias: mocks.byAlias,
}))

const { resolveUsername } = await import('./resolve-username')

const notFound = () =>
  new ApiError({
    message: 'Not found',
    status: 404,
    code: 'LANDING_CREATOR_NOT_FOUND',
  })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.hint.mockResolvedValue(null)
  mocks.byAlias.mockResolvedValue({ id: 4, alias: 'dana' })
})

describe('resolveUsername (FE-PAGE-04, BE-LAND-11)', () => {
  it('resolves a published page to its id', async () => {
    expect(await resolveUsername('Dana')).toEqual({ kind: 'page', id: 4 })
    expect(mocks.byAlias).toHaveBeenCalledWith('Dana')
  })

  it.each(['ab', 'a'.repeat(31), 'da.na', 'da%20na', 'دانا'])(
    'is not found for the malformed %j, without a request',
    async (raw) => {
      expect(await resolveUsername(raw)).toEqual({ kind: 'notFound' })
      expect(mocks.byAlias).not.toHaveBeenCalled()
      expect(mocks.hint).not.toHaveBeenCalled()
    }
  )

  it.each(['help', 'About', 'CHECKOUT', 'fellowa'])(
    'is not found for the reserved %j, without a request',
    async (raw) => {
      expect(await resolveUsername(raw)).toEqual({ kind: 'notFound' })
      expect(mocks.byAlias).not.toHaveBeenCalled()
    }
  )

  it('sends the owner to their own page before any lookup, any case', async () => {
    mocks.hint.mockResolvedValue({ token: 't', userId: 4 })
    mocks.session.mockResolvedValue({
      token: 't',
      user: { id: 4, alias: 'dana' },
    })

    expect(await resolveUsername('DaNa')).toEqual({ kind: 'own' })
    expect(mocks.byAlias).not.toHaveBeenCalled()
  })

  it('looks another signed-in account up as a visitor', async () => {
    mocks.hint.mockResolvedValue({ token: 't', userId: 7 })
    mocks.session.mockResolvedValue({
      token: 't',
      user: { id: 7, alias: 'sara' },
    })

    expect(await resolveUsername('dana')).toEqual({ kind: 'page', id: 4 })
  })

  it('looks up as a visitor when the session cannot be checked', async () => {
    mocks.hint.mockResolvedValue({ token: 't', userId: 4 })
    mocks.session.mockRejectedValue(new Error('API down'))

    expect(await resolveUsername('dana')).toEqual({ kind: 'page', id: 4 })
  })

  it('is not found for an unknown or unpublished username (404)', async () => {
    mocks.byAlias.mockRejectedValue(notFound())

    expect(await resolveUsername('nobody')).toEqual({ kind: 'notFound' })
  })

  it('lets any other failure reach the error boundary', async () => {
    mocks.byAlias.mockRejectedValue(
      new ApiError({ message: 'boom', status: 500 })
    )

    await expect(resolveUsername('dana')).rejects.toMatchObject({
      status: 500,
    })
  })
})

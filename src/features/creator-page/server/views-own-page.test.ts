import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ hint: vi.fn(), session: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/features/auth/server', () => ({
  readOptionalSessionToken: auth.hint,
  getSession: auth.session,
}))

const { viewsOwnPage } = await import('./views-own-page')

beforeEach(() => {
  vi.clearAllMocks()
  auth.hint.mockResolvedValue({ token: 't', userId: 4 })
  auth.session.mockResolvedValue({ token: 't', user: { id: 4 } })
})

describe('viewsOwnPage (FE-PAGE-04)', () => {
  it('is the owner when the validated session is this page', async () => {
    expect(await viewsOwnPage('4')).toBe(true)
  })

  it('asks nothing for an anonymous viewer', async () => {
    auth.hint.mockResolvedValue(null)
    expect(await viewsOwnPage('4')).toBe(false)
    expect(auth.session).not.toHaveBeenCalled()
  })

  it('asks nothing for another account', async () => {
    auth.hint.mockResolvedValue({ token: 't', userId: 7 })
    expect(await viewsOwnPage('4')).toBe(false)
    expect(auth.session).not.toHaveBeenCalled()
  })

  it('trusts the validated session, not the cookie hint', async () => {
    auth.session.mockResolvedValue({ token: 't', user: { id: 7 } })
    expect(await viewsOwnPage('4')).toBe(false)
    auth.session.mockResolvedValue(null)
    expect(await viewsOwnPage('4')).toBe(false)
  })

  it('shows the page when the session cannot be checked', async () => {
    auth.session.mockRejectedValue(new Error('API down'))
    expect(await viewsOwnPage('4')).toBe(false)
  })

  it.each(['04', 'abc', '0'])(
    'is never the owner for the non-canonical id %j',
    async (raw) => {
      expect(await viewsOwnPage(raw)).toBe(false)
      expect(auth.hint).not.toHaveBeenCalled()
    }
  )
})

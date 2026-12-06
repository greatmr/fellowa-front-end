import { HttpResponse, http } from 'msw'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '../../../../test/msw/server'

const request = vi.hoisted(() => ({
  origin: 'https://fellowa.test',
  cookie: '',
}))
vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ origin: request.origin }),
  cookies: async () => ({
    get: () =>
      request.cookie
        ? { name: 'fellowa_session', value: request.cookie }
        : undefined,
  }),
}))

const apiOrigin = 'https://api.fellowa.test/api'
vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', apiOrigin)
vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://fellowa.test')
const { deleteOwnGoalAction, getOwnGoalAction, saveOwnGoalAction } =
  await import('./goal-actions')
afterAll(() => vi.unstubAllEnvs())

const tokenExpiry = Math.floor(Date.now() / 1000) + 3600

function token(userId = 42) {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, exp: tokenExpiry })
  ).toString('base64url')
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.backendSignature`
}

const goal = {
  id: 3,
  title: 'New microphone',
  description: null,
  targetAmount: 5_000_000,
  raisedAmount: 1_250_000,
  isVisible: true,
  updatedAt: '2026-12-05T10:00:00.000Z',
}
const payload = {
  title: 'New microphone',
  description: null,
  targetAmount: 5_000_000,
  raisedAmount: 1_250_000,
  isVisible: true,
}

const calls: { method: string; body: unknown; auth: string | null }[] = []
const failure = (status: number, code: string) =>
  HttpResponse.json(
    { data: null, errors: [{ message: code, code }] },
    { status }
  )

beforeEach(() => {
  request.origin = 'https://fellowa.test'
  request.cookie = token()
  calls.length = 0
  server.use(
    http.get(`${apiOrigin}/user/42/profile`, () =>
      HttpResponse.json({
        data: {
          id: 42,
          email: 'me@example.com',
          alias: 'me',
          isVerified: true,
          displayName: 'Sara',
          hasPassword: true,
        },
        errors: null,
      })
    ),
    http.get(`${apiOrigin}/user/goal`, ({ request: r }) => {
      calls.push({
        method: 'GET',
        body: null,
        auth: r.headers.get('authorization'),
      })
      return HttpResponse.json({ data: goal, errors: null })
    }),
    http.put(`${apiOrigin}/user/goal`, async ({ request: r }) => {
      calls.push({
        method: 'PUT',
        body: await r.json(),
        auth: r.headers.get('authorization'),
      })
      return HttpResponse.json({ data: goal, errors: null })
    }),
    http.delete(`${apiOrigin}/user/goal`, ({ request: r }) => {
      calls.push({
        method: 'DELETE',
        body: null,
        auth: r.headers.get('authorization'),
      })
      return HttpResponse.json({
        data: { message: 'Goal removed' },
        errors: null,
      })
    })
  )
})

describe('goal server boundary (BE-USER-09, FE-PAGE-05)', () => {
  it("reads the owner's goal with the session token", async () => {
    expect(await getOwnGoalAction(42)).toEqual({ ok: true, data: goal })
    expect(calls).toEqual([
      { method: 'GET', body: null, auth: `Bearer ${token()}` },
    ])
  })

  it('reads no goal as null', async () => {
    server.use(
      http.get(`${apiOrigin}/user/goal`, () =>
        HttpResponse.json({ data: null, errors: null })
      )
    )

    expect(await getOwnGoalAction(42)).toEqual({ ok: true, data: null })
  })

  it('saves the checked payload, mapping an empty description to null', async () => {
    expect(
      await saveOwnGoalAction(42, {
        ...payload,
        title: '  New microphone ',
        description: '  ',
      })
    ).toEqual({ ok: true, data: goal })
    expect(calls).toEqual([
      { method: 'PUT', body: payload, auth: `Bearer ${token()}` },
    ])
  })

  it('refuses an invalid payload without calling the API', async () => {
    expect(
      await saveOwnGoalAction(42, { ...payload, targetAmount: 0 })
    ).toEqual({ ok: false, status: 400, code: 'INVALID_REQUEST' })
    expect(calls).toEqual([])
  })

  it('passes USER_ALIAS_REQUIRED through', async () => {
    server.use(
      http.put(`${apiOrigin}/user/goal`, () =>
        failure(400, 'USER_ALIAS_REQUIRED')
      )
    )

    expect(await saveOwnGoalAction(42, payload)).toEqual(
      expect.objectContaining({
        ok: false,
        status: 400,
        code: 'USER_ALIAS_REQUIRED',
      })
    )
  })

  it('returns what the API said, for the dialog to show', async () => {
    server.use(
      http.put(`${apiOrigin}/user/goal`, () =>
        failure(500, 'INTERNAL_SERVER_ERROR')
      )
    )

    expect(await saveOwnGoalAction(42, payload)).toEqual(
      expect.objectContaining({
        ok: false,
        status: 500,
        messages: ['INTERNAL_SERVER_ERROR'],
      })
    )
  })

  it('reports a malformed goal response', async () => {
    server.use(
      http.put(`${apiOrigin}/user/goal`, () =>
        HttpResponse.json({ data: { id: 3 }, errors: null })
      )
    )

    expect(await saveOwnGoalAction(42, payload)).toEqual(
      expect.objectContaining({ ok: false, code: 'INVALID_GOAL_RESPONSE' })
    )
  })

  it('deletes the goal', async () => {
    expect(await deleteOwnGoalAction(42)).toEqual({ ok: true, data: null })
    expect(calls).toEqual([
      { method: 'DELETE', body: null, auth: `Bearer ${token()}` },
    ])
  })

  it('needs a session', async () => {
    request.cookie = ''

    expect(await saveOwnGoalAction(42, payload)).toEqual({
      ok: false,
      status: 401,
      code: 'SESSION_EXPIRED',
    })
    expect(calls).toEqual([])
  })

  it('refuses a cross-site request', async () => {
    request.origin = 'https://attacker.example'

    expect(await deleteOwnGoalAction(42)).toEqual({
      ok: false,
      status: 403,
      code: 'INVALID_REQUEST',
    })
    expect(calls).toEqual([])
  })

  it('refuses a session for another account than the page rendered for', async () => {
    expect(await getOwnGoalAction(7)).toEqual(
      expect.objectContaining({ ok: false })
    )
    expect(calls).toEqual([])
  })
})

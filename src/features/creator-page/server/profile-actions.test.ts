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
const {
  deleteOwnImageAction,
  updateOwnAboutAction,
  updateOwnCategoryAction,
  uploadOwnImageAction,
} = await import('./profile-actions')
afterAll(() => vi.unstubAllEnvs())

const tokenExpiry = Math.floor(Date.now() / 1000) + 3600

function token(userId = 42) {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, exp: tokenExpiry })
  ).toString('base64url')
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.backendSignature`
}

type Call = {
  method: string
  path: string
  query: string
  body: unknown
  auth: string | null
}
const calls: Call[] = []
const failure = (status: number, code: string) =>
  HttpResponse.json(
    { data: null, errors: [{ message: code, code }] },
    { status }
  )
const record = (r: Request, body: unknown) =>
  calls.push({
    method: r.method,
    path: new URL(r.url).pathname,
    query: new URL(r.url).search,
    body,
    auth: r.headers.get('authorization'),
  })
const message = (text: string) =>
  HttpResponse.json({ data: { message: text }, errors: null })

const png = () =>
  new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' })
const formWith = (file: File) => {
  const form = new FormData()
  form.append('image', file)
  return form
}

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
    // `UserService.updateAbout` / `updateCategory` answer a message only.
    http.put(`${apiOrigin}/user/about`, async ({ request: r }) => {
      record(r, await r.json())
      return message('About info updated')
    }),
    http.put(`${apiOrigin}/user/category`, async ({ request: r }) => {
      record(r, await r.json())
      return message('Category updated')
    }),
    // `{ id, type, url }`, the id being the type (BE-PLAT-13).
    http.post(`${apiOrigin}/user/image`, async ({ request: r }) => {
      const form = await r.formData()
      const image = form.get('image')
      record(r, image instanceof File ? image.name : null)
      const type = Number(new URL(r.url).searchParams.get('type'))
      return HttpResponse.json({
        data: { id: type, type, url: 'https://cdn.fellowa.test/i.png' },
        errors: null,
      })
    }),
    http.delete(`${apiOrigin}/user/image/:type`, ({ request: r }) => {
      record(r, null)
      return message('Image deleted')
    })
  )
})

describe('edit-profile server boundary (BE-USER-10, FE-PAGE-07)', () => {
  it('sends only the given about fields with the session token', async () => {
    expect(
      await updateOwnAboutAction(42, {
        pageName: 'Dana Atelier',
        telegramLink: null,
        showPublicStats: false,
      })
    ).toEqual({ ok: true, data: null })
    expect(calls).toEqual([
      {
        method: 'PUT',
        path: '/api/user/about',
        query: '',
        body: {
          pageName: 'Dana Atelier',
          telegramLink: null,
          showPublicStats: false,
        },
        auth: `Bearer ${token()}`,
      },
    ])
  })

  it('refuses an invalid or empty about payload without calling the API', async () => {
    for (const input of [
      {},
      { pageName: 'a' },
      { aboutText: 'x'.repeat(2001) },
      { websiteLink: 'javascript:alert(1)' },
    ]) {
      expect(await updateOwnAboutAction(42, input)).toEqual({
        ok: false,
        status: 400,
        code: 'INVALID_REQUEST',
      })
    }
    expect(calls).toEqual([])
  })

  it('passes USER_ALIAS_REQUIRED through', async () => {
    server.use(
      http.put(`${apiOrigin}/user/about`, () =>
        failure(400, 'USER_ALIAS_REQUIRED')
      )
    )

    expect(await updateOwnAboutAction(42, { bio: 'Hi' })).toEqual(
      expect.objectContaining({ status: 400, code: 'USER_ALIAS_REQUIRED' })
    )
  })

  it('sets the category, and refuses an id out of range', async () => {
    expect(await updateOwnCategoryAction(42, 3)).toEqual({
      ok: true,
      data: null,
    })
    expect(await updateOwnCategoryAction(42, 0)).toEqual(
      expect.objectContaining({ code: 'INVALID_REQUEST' })
    )
    expect(calls).toEqual([
      {
        method: 'PUT',
        path: '/api/user/category',
        query: '',
        body: { categoryId: 3 },
        auth: `Bearer ${token()}`,
      },
    ])
  })

  it.each([
    [0, '?type=0'],
    [1, '?type=1'],
  ] as const)(
    'uploads image type %i as multipart field `image`',
    async (type, query) => {
      expect(await uploadOwnImageAction(42, type, formWith(png()))).toEqual({
        ok: true,
        data: null,
      })
      expect(calls).toEqual([
        {
          method: 'POST',
          path: '/api/user/image',
          query,
          body: 'avatar.png',
          auth: `Bearer ${token()}`,
        },
      ])
    }
  )

  it('refuses a file of another type or over 10 MB before sending', async () => {
    const text = new File(['x'], 'a.txt', { type: 'text/plain' })
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.png', {
      type: 'image/png',
    })
    for (const file of [text, big]) {
      expect(await uploadOwnImageAction(42, 1, formWith(file))).toEqual(
        expect.objectContaining({ code: 'INVALID_REQUEST' })
      )
    }
    expect(calls).toEqual([])
  })

  it.each([
    [413, 'UPLOAD_TOO_LARGE'],
    [415, 'UPLOAD_TYPE_NOT_ALLOWED'],
  ])('passes %i %s through', async (status, code) => {
    server.use(
      http.post(`${apiOrigin}/user/image`, () => failure(status, code))
    )

    expect(await uploadOwnImageAction(42, 0, formWith(png()))).toEqual(
      expect.objectContaining({ ok: false, status, code })
    )
  })

  it('removes an image, and treats one already gone as removed', async () => {
    expect(await deleteOwnImageAction(42, 1)).toEqual({ ok: true, data: null })
    expect(calls.map((c) => c.path)).toEqual(['/api/user/image/1'])

    server.use(
      http.delete(`${apiOrigin}/user/image/:type`, () =>
        failure(404, 'USER_IMAGE_NOT_FOUND')
      )
    )
    expect(await deleteOwnImageAction(42, 0)).toEqual({ ok: true, data: null })
  })

  it('refuses a cross-site request and another account', async () => {
    request.origin = 'https://attacker.example'
    expect(await updateOwnCategoryAction(42, 3)).toEqual({
      ok: false,
      status: 403,
      code: 'INVALID_REQUEST',
    })
    request.origin = 'https://fellowa.test'
    expect(await deleteOwnImageAction(7, 0)).toEqual(
      expect.objectContaining({ ok: false })
    )
    expect(calls).toEqual([])
  })
})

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
  listOwnImagesAction,
  setOwnCurrentImageAction,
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
/** `CreatorImageView` as `toCreatorImage` builds it (BE-USER-12). */
const galleryImage = (
  id: number,
  kind: 'avatar' | 'cover',
  isCurrent = false
) => ({
  id,
  kind,
  url: `https://cdn.fellowa.test/${kind}/${id}.png`,
  isCurrent,
  createdAt: '2026-12-06T10:00:00.000Z',
})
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
    // BE-USER-12 galleries, newest first.
    http.get(`${apiOrigin}/user/images`, ({ request: r }) => {
      record(r, null)
      const kind = new URL(r.url).searchParams.get('kind')
      return HttpResponse.json({
        data:
          kind === 'cover'
            ? [galleryImage(9, 'cover', true), galleryImage(8, 'cover')]
            : [],
        errors: null,
      })
    }),
    http.post(`${apiOrigin}/user/images`, async ({ request: r }) => {
      const form = await r.formData()
      const image = form.get('image')
      record(r, image instanceof File ? image.name : null)
      const kind = new URL(r.url).searchParams.get('kind')
      return HttpResponse.json(
        {
          data: galleryImage(10, kind === 'cover' ? 'cover' : 'avatar', true),
          errors: null,
        },
        { status: 201 }
      )
    }),
    http.put(
      `${apiOrigin}/user/images/:id/current`,
      ({ request: r, params }) => {
        record(r, null)
        return HttpResponse.json({
          data: galleryImage(Number(params.id), 'cover', true),
          errors: null,
        })
      }
    ),
    http.delete(`${apiOrigin}/user/images/:id`, ({ request: r }) => {
      record(r, null)
      return message('Image deleted')
    })
  )
})

describe('edit-profile server boundary (BE-USER-10/12, FE-PAGE-07/08)', () => {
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

  it('lists a gallery by kind, newest first', async () => {
    expect(await listOwnImagesAction(42, 'cover')).toEqual({
      ok: true,
      data: [galleryImage(9, 'cover', true), galleryImage(8, 'cover')],
    })
    expect(calls).toEqual([
      {
        method: 'GET',
        path: '/api/user/images',
        query: '?kind=cover',
        body: null,
        auth: `Bearer ${token()}`,
      },
    ])
  })

  it('leaves out an image without an http(s) URL, and refuses another kind', async () => {
    server.use(
      http.get(`${apiOrigin}/user/images`, () =>
        HttpResponse.json({
          data: [
            galleryImage(3, 'avatar', true),
            { ...galleryImage(2, 'avatar'), url: 'user_file/image/2.png' },
          ],
          errors: null,
        })
      )
    )
    expect(await listOwnImagesAction(42, 'avatar')).toEqual({
      ok: true,
      data: [galleryImage(3, 'avatar', true)],
    })
    expect(await listOwnImagesAction(42, 'cover')).toEqual({
      ok: false,
      code: 'INVALID_IMAGE_RESPONSE',
    })
  })

  it('refuses an unknown kind without calling the API', async () => {
    expect(
      await listOwnImagesAction(42, 'header' as unknown as 'cover')
    ).toEqual(expect.objectContaining({ code: 'INVALID_REQUEST' }))
    expect(calls).toEqual([])
  })

  it.each([
    ['avatar', '?kind=avatar'],
    ['cover', '?kind=cover'],
  ] as const)(
    'uploads to the %s gallery as multipart field `image`',
    async (kind, query) => {
      expect(await uploadOwnImageAction(42, kind, formWith(png()))).toEqual({
        ok: true,
        data: galleryImage(10, kind, true),
      })
      expect(calls).toEqual([
        {
          method: 'POST',
          path: '/api/user/images',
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
      expect(await uploadOwnImageAction(42, 'cover', formWith(file))).toEqual(
        expect.objectContaining({ code: 'INVALID_REQUEST' })
      )
    }
    expect(calls).toEqual([])
  })

  it.each([
    [409, 'USER_IMAGE_LIMIT_REACHED'],
    [413, 'UPLOAD_TOO_LARGE'],
    [415, 'UPLOAD_TYPE_NOT_ALLOWED'],
  ])('passes %i %s through', async (status, code) => {
    server.use(
      http.post(`${apiOrigin}/user/images`, () => failure(status, code))
    )

    expect(await uploadOwnImageAction(42, 'avatar', formWith(png()))).toEqual(
      expect.objectContaining({ ok: false, status, code })
    )
  })

  it('makes an image current, and passes USER_IMAGE_NOT_FOUND through', async () => {
    expect(await setOwnCurrentImageAction(42, 8)).toEqual({
      ok: true,
      data: galleryImage(8, 'cover', true),
    })
    expect(calls.map((c) => [c.method, c.path])).toEqual([
      ['PUT', '/api/user/images/8/current'],
    ])

    server.use(
      http.put(`${apiOrigin}/user/images/:id/current`, () =>
        failure(404, 'USER_IMAGE_NOT_FOUND')
      )
    )
    expect(await setOwnCurrentImageAction(42, 8)).toEqual(
      expect.objectContaining({ status: 404, code: 'USER_IMAGE_NOT_FOUND' })
    )
    expect(await setOwnCurrentImageAction(42, 0)).toEqual(
      expect.objectContaining({ code: 'INVALID_REQUEST' })
    )
  })

  it('deletes an image, and treats one already gone as deleted', async () => {
    expect(await deleteOwnImageAction(42, 8)).toEqual({ ok: true, data: null })
    expect(calls.map((c) => [c.method, c.path])).toEqual([
      ['DELETE', '/api/user/images/8'],
    ])

    server.use(
      http.delete(`${apiOrigin}/user/images/:id`, () =>
        failure(404, 'USER_IMAGE_NOT_FOUND')
      )
    )
    expect(await deleteOwnImageAction(42, 8)).toEqual({ ok: true, data: null })
    expect(await deleteOwnImageAction(42, 1.5)).toEqual(
      expect.objectContaining({ code: 'INVALID_REQUEST' })
    )
  })

  it('refuses a cross-site request and another account', async () => {
    request.origin = 'https://attacker.example'
    expect(await updateOwnCategoryAction(42, 3)).toEqual({
      ok: false,
      status: 403,
      code: 'INVALID_REQUEST',
    })
    request.origin = 'https://fellowa.test'
    expect(await deleteOwnImageAction(7, 8)).toEqual(
      expect.objectContaining({ ok: false })
    )
    expect(calls).toEqual([])
  })
})

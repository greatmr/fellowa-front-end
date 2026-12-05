import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as I18nNavigation from '@/i18n/navigation'

// The route's own decision: the signed-in owner goes to `/me` (FE-PAGE-04).
// `viewsOwnPage`, the loader and the view have their own tests.
const mocks = vi.hoisted(() => ({
  own: vi.fn(),
  load: vi.fn(),
  redirect: vi.fn((): never => {
    throw new Error('NEXT_REDIRECT')
  }),
  notFound: vi.fn((): never => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))
vi.mock('@/features/creator-page/server/views-own-page', () => ({
  viewsOwnPage: mocks.own,
}))
vi.mock('@/features/creator-page/server/load-creator-page', () => ({
  loadCreatorPage: mocks.load,
}))
vi.mock('@/i18n/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof I18nNavigation>()),
  redirect: mocks.redirect,
}))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  notFound: mocks.notFound,
}))
vi.mock('next-intl/server', () => ({ setRequestLocale: () => {} }))

vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.fellowa.test/api')
const { default: Page } = await import('./page')
afterAll(() => vi.unstubAllEnvs())

const props = (tab?: string | string[]) => ({
  params: Promise.resolve({ locale: 'en', id: '4' }),
  searchParams: Promise.resolve({ tab }),
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.load.mockResolvedValue(null)
})

describe('/creators/:id for its owner (FE-PAGE-04)', () => {
  it.each<[string | string[] | undefined, Record<string, string>]>([
    [undefined, {}],
    ['tiers', { tab: 'tiers' }],
    [['tiers', 'about'], {}],
  ])('sends the owner to /me with tab %j', async (tab, query) => {
    mocks.own.mockResolvedValue(true)

    await expect(Page(props(tab))).rejects.toThrow('NEXT_REDIRECT')
    expect(mocks.own).toHaveBeenCalledWith('4')
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: { pathname: '/me', query },
      locale: 'en',
    })
    expect(mocks.load).not.toHaveBeenCalled()
  })

  it('renders the page for anyone else', async () => {
    mocks.own.mockResolvedValue(false)

    await expect(Page(props())).rejects.toThrow('NEXT_NOT_FOUND')
    expect(mocks.redirect).not.toHaveBeenCalled()
    expect(mocks.load).toHaveBeenCalledWith('4')
  })
})

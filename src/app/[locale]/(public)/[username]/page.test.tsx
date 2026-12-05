import { beforeEach, describe, expect, it, vi } from 'vitest'

import type * as I18nNavigation from '@/i18n/navigation'

// The route's own decisions; `resolveUsername` has its own tests.
const mocks = vi.hoisted(() => ({
  resolve: vi.fn(),
  redirect: vi.fn((): never => {
    throw new Error('NEXT_REDIRECT')
  }),
  notFound: vi.fn((): never => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))
vi.mock('@/features/creator-page/server/resolve-username', () => ({
  resolveUsername: mocks.resolve,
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

const { default: Page } = await import('./page')

const props = (username: string) => ({
  params: Promise.resolve({ locale: 'en', username }),
})

beforeEach(() => vi.clearAllMocks())

describe('/<username> (FE-PAGE-04, FQ-37)', () => {
  it('sends a visitor to the page by id', async () => {
    mocks.resolve.mockResolvedValue({ kind: 'page', id: 4 })

    await expect(Page(props('dana'))).rejects.toThrow('NEXT_REDIRECT')
    expect(mocks.resolve).toHaveBeenCalledWith('dana')
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/creators/4',
      locale: 'en',
    })
  })

  it('sends the owner to /me', async () => {
    mocks.resolve.mockResolvedValue({ kind: 'own' })

    await expect(Page(props('dana'))).rejects.toThrow('NEXT_REDIRECT')
    expect(mocks.redirect).toHaveBeenCalledWith({ href: '/me', locale: 'en' })
  })

  it('is the 404 for anything that is not a public page', async () => {
    mocks.resolve.mockResolvedValue({ kind: 'notFound' })

    await expect(Page(props('nobody'))).rejects.toThrow('NEXT_NOT_FOUND')
    expect(mocks.redirect).not.toHaveBeenCalled()
  })
})

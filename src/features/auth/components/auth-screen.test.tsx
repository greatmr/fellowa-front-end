import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AuthUser } from '@/features/auth/types'

/**
 * The sign-up step screens are async server components: they read the
 * session and either redirect or render the step's form. They are called
 * directly here (jsdom cannot render a server component), with the session
 * read and `redirect` replaced; what they return is the form element.
 */
const mocked = vi.hoisted(() => {
  class Redirected extends Error {
    constructor(readonly target: unknown) {
      super('redirect')
    }
  }
  return { session: null as unknown, Redirected }
})
vi.mock('@/features/auth/server/session', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getSession: async () => mocked.session,
}))
vi.mock('@/i18n/navigation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  redirect: (target: unknown) => {
    throw new mocked.Redirected(target)
  },
}))

vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.fellowa.test/api')
vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://fellowa.test')
const { InterestsScreen, PageAddressScreen } = await import('./auth-screen')
const { InterestsForm } = await import('./interests-form')
const { PageAddressForm } = await import('./page-address-form')
afterAll(() => vi.unstubAllEnvs())

/** The owner profile the session read: a creator with a page by default. */
function signIn(user: Partial<AuthUser> = {}) {
  mocked.session = {
    token: 'token',
    expiresAt: new Date(Date.now() + 3_600_000),
    user: {
      id: 42,
      email: null,
      alias: 'sara_art',
      isVerified: true,
      displayName: 'Sara',
      hasPassword: false,
      categoryId: 7,
      ...user,
    } satisfies AuthUser,
  }
}

const props = (query: Record<string, string> = {}) => ({
  locale: 'en' as const,
  searchParams: Promise.resolve(query),
})

async function redirectOf(screen: Promise<unknown>) {
  try {
    await screen
  } catch (error) {
    if (error instanceof mocked.Redirected) return error.target
    throw error
  }
  throw new Error('rendered instead of redirecting')
}

const to = (href: unknown) => ({ href, locale: 'en' })

beforeEach(() => {
  mocked.session = null
})

describe('PageAddressScreen (/auth/url)', () => {
  it.each([
    [{}, '/auth'],
    [
      { returnTo: '/settings' },
      { pathname: '/auth', query: { returnTo: '/settings' } },
    ],
  ])('signed out with %j, sends the account to %j', async (query, href) => {
    expect(await redirectOf(PageAddressScreen(props(query)))).toEqual(to(href))
  })

  it('sends an unverified account to verify its email', async () => {
    signIn({ isVerified: false })
    expect(await redirectOf(PageAddressScreen(props()))).toEqual(
      to('/auth/verify-email')
    )
  })

  it('in sign-up, with no page yet, shows step 2 going on to the interests', async () => {
    signIn({ alias: null })
    const element = await PageAddressScreen(props())
    expect(element.type).toBe(PageAddressForm)
    expect(element.props).toMatchObject({
      destination: '/auth/interests',
      returnTo: undefined,
      currentAddress: null,
      backFromInterests: false,
      // FQ-37: the username link's host, from NEXT_PUBLIC_APP_URL.
      addressPrefix: 'fellowa.test/',
    })
  })

  it('on a plain visit, sends an account that has a page on to the atelier', async () => {
    signIn()
    expect(await redirectOf(PageAddressScreen(props()))).toEqual(
      to('/dashboard')
    )
  })

  it.each([{ from: 'elsewhere' }, { from: '' }])(
    'does not take %j for a return from the interests step',
    async (query) => {
      signIn()
      expect(await redirectOf(PageAddressScreen(props(query)))).toEqual(
        to('/dashboard')
      )
    }
  )

  it('back from the interests step, shows the page address to keep or change', async () => {
    signIn()
    const element = await PageAddressScreen(props({ from: 'interests' }))
    expect(element.type).toBe(PageAddressForm)
    expect(element.props).toMatchObject({
      destination: '/auth/interests',
      currentAddress: 'sara_art',
      backFromInterests: true,
    })
  })

  describe('stand-alone, opened from a page (FE-ONB-02), as on develop', () => {
    it.each<Record<string, string>>([
      { returnTo: '/settings' },
      { returnTo: '/settings', from: 'interests' },
    ])('sends an account that has a page back there (%j)', async (query) => {
      signIn()
      expect(await redirectOf(PageAddressScreen(props(query)))).toEqual(
        to('/settings')
      )
    })

    it('shows the step with no page, going back there afterwards', async () => {
      signIn({ alias: null })
      const element = await PageAddressScreen(props({ returnTo: '/dashboard' }))
      expect(element.type).toBe(PageAddressForm)
      expect(element.props).toMatchObject({
        destination: '/dashboard',
        returnTo: '/dashboard',
        currentAddress: null,
        backFromInterests: false,
      })
    })
  })
})

describe('InterestsScreen (/auth/interests)', () => {
  it('signed out, sends the account to sign in', async () => {
    expect(await redirectOf(InterestsScreen(props()))).toEqual(to('/auth'))
  })

  // FE-AUTH-10 (FQ-36): the last step of sign-up, page or not; the
  // page-category step that followed it for a page is retired.
  it.each<[Partial<AuthUser>, Record<string, string>, string]>([
    [{}, {}, '/dashboard'],
    [{}, { returnTo: '/settings' }, '/settings'],
    [{ alias: null }, {}, '/dashboard'],
    [{ alias: null }, { returnTo: '/creators/5' }, '/creators/5'],
  ])(
    'for %j with %j, goes on to the destination %s',
    async (user, query, next) => {
      signIn(user)
      const element = await InterestsScreen(props(query))
      expect(element.type).toBe(InterestsForm)
      expect(element.props).toEqual({ viewerId: 42, next })
    }
  )
})

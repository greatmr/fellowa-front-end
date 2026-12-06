import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type * as I18nNavigation from '@/i18n/navigation'
import { renderWithIntl } from '../../../../test/render'

vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.fellowa.test/api')
vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://fellowa.test/')

const mocks = vi.hoisted(() => ({ publish: vi.fn(), refresh: vi.fn() }))
vi.mock('@/features/dashboard/server/actions', () => ({
  publishPageAction: mocks.publish,
}))
vi.mock('@/i18n/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof I18nNavigation>()),
  useRouter: () => ({ refresh: mocks.refresh }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/features/creator-page/server/goal-actions', () => ({
  getOwnGoalAction: vi.fn(),
  saveOwnGoalAction: vi.fn(),
  deleteOwnGoalAction: vi.fn(),
  uploadOwnGoalImageAction: vi.fn(),
  deleteOwnGoalImageAction: vi.fn(),
}))

const { CreatorDashboard } = await import('./creator-dashboard')

const withQuery = (ui: React.ReactElement) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {ui}
  </QueryClientProvider>
)

describe('CreatorDashboard (FE-STUDIO-03/05)', () => {
  it('wires the username link (FQ-37), the edit link, the headings and one shared publish action', async () => {
    mocks.publish.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    renderWithIntl(
      withQuery(
        <CreatorDashboard
          viewerId={42}
          facts={{
            username: 'sara',
            hasBasics: false,
            hasTier: true,
            hasPost: false,
            isPublished: false,
          }}
          identity={{
            pageName: 'Sara Atelier',
            displayName: null,
            alias: 'sara',
            avatarUrl: null,
          }}
          recentPosts={{ ok: true, posts: [] }}
          ownGoal={{ goal: null }}
        />
      ),
      { locale: 'en', strict: true }
    )

    expect(screen.getByText('fellowa.test/sara')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit page' })).toHaveAttribute(
      'href',
      '/me'
    )
    // The band's page name is the page's one h1; «Home» heads the column.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Sara Atelier' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Home' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Studio funding and donation goal' })
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Publish page' }))
    expect(
      screen.getByRole('button', { name: /Publish your page/ })
    ).toBeDisabled()
    expect(mocks.publish).toHaveBeenCalledExactlyOnceWith(42)
  })

  it('shows no address row before the page has a username', () => {
    renderWithIntl(
      withQuery(
        <CreatorDashboard
          viewerId={42}
          facts={{
            username: null,
            hasBasics: false,
            hasTier: false,
            hasPost: false,
            isPublished: false,
          }}
          identity={{
            pageName: null,
            displayName: 'Sara',
            alias: null,
            avatarUrl: null,
          }}
          recentPosts={{ ok: true, posts: [] }}
          ownGoal={{ goal: null }}
        />
      ),
      { locale: 'en', strict: true }
    )

    expect(
      screen.queryByRole('button', { name: 'Copy address' })
    ).not.toBeInTheDocument()
  })
})

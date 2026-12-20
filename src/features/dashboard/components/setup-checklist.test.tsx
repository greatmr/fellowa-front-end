import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreatorGoal } from '@/features/creator-page'
import type * as I18nNavigation from '@/i18n/navigation'
import type { SetupFacts } from '@/features/dashboard/types/dashboard'
import { renderWithIntl } from '../../../../test/render'

const mocks = vi.hoisted(() => ({
  publish: vi.fn(),
  refresh: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@/features/dashboard/server/actions', () => ({
  publishPageAction: mocks.publish,
}))
vi.mock('@/features/creator-page/server/goal-actions', () => ({
  getOwnGoalAction: vi.fn(),
  saveOwnGoalAction: vi.fn(),
  deleteOwnGoalAction: vi.fn(),
  uploadOwnGoalImageAction: vi.fn(),
  deleteOwnGoalImageAction: vi.fn(),
}))
vi.mock('@/i18n/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof I18nNavigation>()),
  useRouter: () => ({ refresh: mocks.refresh }),
}))
vi.mock('sonner', () => ({ toast: mocks.toast }))

const { SetupChecklist } = await import('./setup-checklist')
const { PublishPageProvider } = await import('./publish-page-provider')
const { DashboardGoalProvider } = await import('./dashboard-goal-provider')

const fresh: SetupFacts = {
  username: null,
  hasBasics: false,
  hasTier: false,
  hasPost: false,
  isPublished: false,
}

const link = { display: 'fellowa.test/sara', url: 'https://fellowa.test/sara' }

function renderChecklist(
  facts: SetupFacts,
  {
    locale = 'en',
    goal = null,
    withLink = facts.username !== null,
  }: {
    locale?: 'en' | 'fa'
    goal?: CreatorGoal | null
    withLink?: boolean
  } = {}
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <PublishPageProvider viewerId={42}>
        <DashboardGoalProvider viewerId={42} hasPage initial={{ goal }}>
          <SetupChecklist facts={facts} link={withLink ? link : null} />
        </DashboardGoalProvider>
      </PublishPageProvider>
    </QueryClientProvider>,
    { locale, strict: true }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SetupChecklist (FE-STUDIO-05, CP-04; DashboardView :399-524 @ a20b536)', () => {
  it('shows the four design steps, the welcome title, a draft badge and no progress', () => {
    renderChecklist(fresh)

    expect(
      screen.getByRole('heading', { name: 'Welcome to Fellowa' })
    ).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('Complete your page basics')
    expect(items[0]).toHaveTextContent(
      'Add a page name, a profile photo and a short intro'
    )
    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.getByText('0 of 4 done')).toBeInTheDocument()
    expect(screen.getByText('0%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '0'
    )
  })

  it('links the steps whose screen exists', () => {
    renderChecklist({ ...fresh, username: 'sara' })

    expect(
      screen.getByRole('link', { name: /Complete your page basics/ })
    ).toHaveAttribute('href', '/me')
    expect(
      screen.getByRole('link', { name: /Publish your first post/ })
    ).toHaveAttribute('href', '/posts/new')
  })

  it('shows the username link inside the card; copy waits for publication', () => {
    const { unmount } = renderChecklist({ ...fresh, username: 'sara' })
    expect(screen.getByText('fellowa.test/sara')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy address' })).toBeDisabled()
    unmount()

    renderChecklist({ ...fresh, username: 'sara', isPublished: true })
    expect(screen.getByRole('button', { name: 'Copy address' })).toBeEnabled()
  })

  it('copies the page link from the promote step once the page is public', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    renderChecklist({ ...fresh, username: 'sara', isPublished: true })

    await user.click(
      screen.getByRole('button', { name: /Share your page link/ })
    )
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      'https://fellowa.test/sara'
    )
    expect(mocks.toast.success).toHaveBeenCalledWith(
      'Your page link was copied!'
    )
  })

  it('offers no promote action before the page is public', () => {
    renderChecklist({ ...fresh, username: 'sara' })
    expect(
      screen.queryByRole('button', { name: /Share your page link/ })
    ).not.toBeInTheDocument()
  })

  it('publishes from the publish row once there is a username and a tier', async () => {
    mocks.publish.mockResolvedValue({ ok: true, data: null })
    const user = userEvent.setup()
    renderChecklist({ ...fresh, username: 'sara', hasTier: true })

    await user.click(screen.getByRole('button', { name: /Publish your page/ }))

    expect(mocks.publish).toHaveBeenCalledExactlyOnceWith(42)
    expect(mocks.refresh).toHaveBeenCalledOnce()
  })

  it('holds the publish row back before there is a tier, without the removed hint', () => {
    renderChecklist({ ...fresh, username: 'sara' })

    const row = screen.getByRole('button', { name: /Publish your page/ })
    expect(row).toBeDisabled()
    // The owner removed the hint (2026-12-06, FE-PAGE-08); CP-05 still holds.
    expect(row).not.toHaveAccessibleDescription()
  })

  it('collapses and expands the step list', async () => {
    const user = userEvent.setup()
    renderChecklist(fresh)

    const toggle = screen.getByRole('button', { name: 'Collapse checklist' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await user.click(toggle)

    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    const expand = screen.getByRole('button', { name: 'Expand checklist' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('0 of 4 done')).toBeInTheDocument()

    await user.click(expand)
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
  })

  it('stays when every step is done, without the draft badge (no «later»)', () => {
    renderChecklist({
      username: 'sara',
      hasBasics: true,
      hasTier: true,
      hasPost: true,
      isPublished: true,
    })
    expect(screen.queryByText('Draft')).not.toBeInTheDocument()
    expect(screen.getByText('4 of 4 done')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Later' })
    ).not.toBeInTheDocument()
  })

  it('renders in Persian with Persian digits', () => {
    renderChecklist(fresh, { locale: 'fa' })

    expect(screen.getByText('۰ از ۴ انجام شد')).toBeInTheDocument()
    expect(screen.getByText('به فلووا خوش آمدید')).toBeInTheDocument()
    expect(screen.getByText('تکمیل اطلاعات پایه صفحه')).toBeInTheDocument()
  })
})

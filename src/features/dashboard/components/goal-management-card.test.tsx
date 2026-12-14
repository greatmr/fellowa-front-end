import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreatorGoal } from '@/features/creator-page'
import { renderWithIntl } from '../../../../test/render'

// The goal routes are tested in goal-actions.test.ts; here only the server
// actions are replaced, the real hooks and QueryClient run.
const goalActions = vi.hoisted(() => ({
  getOwnGoalAction: vi.fn(),
  saveOwnGoalAction: vi.fn(),
  deleteOwnGoalAction: vi.fn(),
  uploadOwnGoalImageAction: vi.fn(),
  deleteOwnGoalImageAction: vi.fn(),
}))
vi.mock('@/features/creator-page/server/goal-actions', () => goalActions)
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const { GoalManagementCard } = await import('./goal-management-card')
const { DashboardGoalProvider } = await import('./dashboard-goal-provider')

const goal: CreatorGoal = {
  id: 3,
  title: 'New microphone',
  description: 'For a warmer sound.',
  targetAmount: 5_000_000,
  raisedAmount: 1_250_000,
  isVisible: true,
  imageUrl: null,
  updatedAt: '2026-12-05T10:00:00.000Z',
  status: 'active' as const,
  createdAt: '2026-12-05T10:00:00.000Z',
  endedAt: null,
  remainingToman: 0,
}

function renderCard(
  initial: { goal: CreatorGoal | null } | null,
  locale: 'en' | 'fa' = 'en'
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <DashboardGoalProvider viewerId={42} hasPage initial={initial}>
        <GoalManagementCard />
      </DashboardGoalProvider>
    </QueryClientProvider>,
    { locale, strict: true }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('GoalManagementCard (FE-STUDIO-05; DashboardView :518-767)', () => {
  it('shows the visible goal with its status, amounts and the public-page link, and no remaining amount', () => {
    renderCard({ goal })

    expect(
      screen.getByRole('heading', { name: 'Studio funding and donation goal' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('Live on your public page • 25% done')
    ).toBeVisible()
    expect(
      screen.getByRole('heading', { name: 'New microphone' })
    ).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '25'
    )
    expect(screen.getByText(/1,250,000/)).toBeInTheDocument()
    expect(screen.getByText(/5,000,000/)).toBeInTheDocument()
    // 5,000,000 − 1,250,000 is client-side money arithmetic: never shown.
    expect(screen.queryByText(/3,750,000/)).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'View on public page' })
    ).toHaveAttribute('href', '/me')
    expect(
      screen.getByRole('button', { name: 'Edit studio goal' })
    ).toBeEnabled()
  })

  it('treats a goal hidden from visitors as not set, and edits it', async () => {
    const user = userEvent.setup()
    renderCard({ goal: { ...goal, isVisible: false } })

    expect(screen.getByText('Not set • ready to launch')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'You have not set a studio funding goal yet',
      })
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Set a new goal' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Goal title')).toHaveValue(
      'New microphone'
    )
  })

  it('prefills the dialog from an idea: title, text and its preset image', async () => {
    const user = userEvent.setup()
    renderCard({ goal: null })

    const ideas = screen.getByRole('group', {
      name: 'Ideas to get started quickly:',
    })
    expect(within(ideas).getAllByRole('button')).toHaveLength(3)
    await user.click(
      within(ideas).getByRole('button', {
        name: /Buy a studio podcast microphone/,
      })
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Goal title')).toHaveValue(
      'Buy a studio podcast microphone'
    )
    expect(
      within(dialog).getByLabelText('The story behind the goal')
    ).toHaveValue(
      'To record our podcasts with a warm, clear sound, we need a professional studio microphone.'
    )
    expect(
      within(dialog).getByRole('button', { pressed: true })
    ).toHaveAccessibleName(/microphone/i)
  })

  it('reads the goal itself when the server could not, and offers a retry on failure', async () => {
    goalActions.getOwnGoalAction.mockResolvedValue({ ok: false, status: 500 })
    renderCard(null)

    expect(
      await screen.findByText('The goal could not be loaded.')
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
  })

  it('holds every goal action back before the page has a username, without reading the goal', () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    renderWithIntl(
      <QueryClientProvider client={client}>
        <DashboardGoalProvider viewerId={42} hasPage={false} initial={null}>
          <GoalManagementCard />
        </DashboardGoalProvider>
      </QueryClientProvider>,
      { locale: 'en', strict: true }
    )

    // `GET /user/goal` answers 400 without a page: not read, no error card.
    expect(goalActions.getOwnGoalAction).not.toHaveBeenCalled()
    expect(
      screen.queryByText('The goal could not be loaded.')
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Set a new goal' })
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Set your first funding goal' })
    ).toBeDisabled()
  })

  it('renders in Persian', () => {
    renderCard({ goal: null }, 'fa')
    expect(screen.getByText('تعریف اولین هدف مالی')).toBeInTheDocument()
    expect(
      screen.getByText('خرید میکروفون استودیویی پادکست')
    ).toBeInTheDocument()
  })
})

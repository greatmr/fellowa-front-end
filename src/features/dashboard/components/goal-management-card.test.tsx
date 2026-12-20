import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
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

describe('GoalManagementCard (FE-STUDIO-05, FE-DASH-05; DashboardView :667-766 @ a20b536)', () => {
  it('shows the visible goal with its amounts and the public-page link, and no remaining amount', () => {
    renderCard({ goal })

    expect(
      screen.getByRole('heading', { name: 'Funding goal and one-time support' })
    ).toBeInTheDocument()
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
      screen.getByRole('button', { name: 'Edit funding goal' })
    ).toBeEnabled()
  })

  it('renders nothing when no goal is shown to visitors', () => {
    const { container } = renderCard({ goal: { ...goal, isVisible: false } })
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when there is no goal', () => {
    const { container } = renderCard({ goal: null })
    expect(container).toBeEmptyDOMElement()
  })

  it('renders in Persian', () => {
    renderCard({ goal }, 'fa')
    expect(
      screen.getByRole('heading', { name: 'هدف مالی و حمایت یک‌باره' })
    ).toBeInTheDocument()
  })
})

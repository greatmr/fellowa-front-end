import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The HTTP boundary is tested in goal-actions.test.ts; the real hooks and
// QueryClient run here, only the server actions are replaced.
const goalActions = vi.hoisted(() => ({
  getOwnGoalAction: vi.fn(),
  saveOwnGoalAction: vi.fn(),
  deleteOwnGoalAction: vi.fn(),
}))
vi.mock('@/features/creator-page/server/goal-actions', () => goalActions)
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import type { CreatorGoal } from '@/features/creator-page/types/creator-page'
import { renderWithIntl } from '../../../../test/render'
import { OwnGoalCard } from './own-goal-card'

const goal: CreatorGoal = {
  id: 3,
  title: 'New microphone',
  description: null,
  targetAmount: 5_000_000,
  raisedAmount: 1_250_000,
  isVisible: false,
  updatedAt: '2026-12-05T10:00:00.000Z',
}

function renderCard(initial: { goal: CreatorGoal | null } | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <OwnGoalCard viewerId={42} initial={initial} />
    </QueryClientProvider>,
    { locale: 'en', strict: true }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  goalActions.getOwnGoalAction.mockResolvedValue({ ok: true, data: null })
})

describe('OwnGoalCard (FQ-38, FE-PAGE-05)', () => {
  it('creates a goal from the empty card, sending integer Toman', async () => {
    const user = userEvent.setup()
    const saved = { ...goal, isVisible: true, raisedAmount: 0 }
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: true, data: saved })
    goalActions.getOwnGoalAction.mockResolvedValue({ ok: true, data: saved })
    renderCard({ goal: null })

    await user.click(screen.getByRole('button', { name: 'Create a goal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Set a goal' })
    await user.type(
      within(dialog).getByLabelText('Goal title'),
      ' New microphone '
    )
    await user.type(within(dialog).getByLabelText('Goal amount'), '5,000,000x')
    await user.click(within(dialog).getByRole('button', { name: 'Save goal' }))

    expect(goalActions.saveOwnGoalAction).toHaveBeenCalledWith(42, {
      title: 'New microphone',
      description: null,
      targetAmount: 5_000_000,
      raisedAmount: 0,
      isVisible: true,
    })
    expect(await screen.findByText('New microphone')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('validates before saving', async () => {
    const user = userEvent.setup()
    renderCard({ goal: null })

    await user.click(screen.getByRole('button', { name: 'Create a goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Save goal' }))

    expect(await within(dialog).findByText('Enter a title.')).toBeVisible()
    expect(within(dialog).getByText('Enter the goal amount.')).toBeVisible()
    expect(goalActions.saveOwnGoalAction).not.toHaveBeenCalled()
  })

  it('shows a hidden goal with its badge and edits it', async () => {
    const user = userEvent.setup()
    goalActions.saveOwnGoalAction.mockResolvedValue({
      ok: true,
      data: { ...goal, isVisible: true },
    })
    renderCard({ goal })

    expect(screen.getByText('Hidden from visitors')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit goal' })
    expect(within(dialog).getByLabelText('Goal title')).toHaveValue(
      'New microphone'
    )
    await user.click(within(dialog).getByRole('switch'))
    await user.click(within(dialog).getByRole('button', { name: 'Save goal' }))

    expect(goalActions.saveOwnGoalAction).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ isVisible: true, raisedAmount: 1_250_000 })
    )
  })

  it.each([
    [
      { status: 400, code: 'USER_ALIAS_REQUIRED' },
      'Choose your page address first.',
    ],
    [
      { status: 400, code: 'VALIDATION_FAILED' },
      'Some values were not accepted. Check the fields.',
    ],
    [
      { status: 401, code: 'SESSION_EXPIRED' },
      'Your session has ended. Sign in again.',
    ],
    [{ status: 500, code: 'INTERNAL' }, "That didn't save. Try again."],
  ])('maps a refused save %o to its message', async (error, message) => {
    const user = userEvent.setup()
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: false, ...error })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Save goal' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('shows what the API said beside the message for a failure the copy does not cover', async () => {
    const user = userEvent.setup()
    goalActions.saveOwnGoalAction.mockResolvedValue({
      ok: false,
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
      messages: ['relation "creator_goal" does not exist'],
    })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Save goal' }))

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent("That didn't save. Try again.")
    expect(alert).toHaveTextContent(
      'Error details: 500 · INTERNAL_SERVER_ERROR · relation "creator_goal" does not exist'
    )
  })

  it('types in the page direction, with the unit beside the amount and Persian digits accepted', async () => {
    const user = userEvent.setup()
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: true, data: goal })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    const title = within(dialog).getByRole('textbox', { name: 'Goal title' })
    const target = within(dialog).getByRole('textbox', {
      name: 'Goal amount',
    })
    for (const field of [title, target]) {
      expect(field).not.toHaveAttribute('dir')
    }
    expect(target.closest('[data-slot="input-group"]')).toHaveTextContent(
      'Toman'
    )

    await user.clear(target)
    await user.type(target, '۲۰۰۰۰۰۰')
    expect(target).toHaveValue('2,000,000')
    await user.click(within(dialog).getByRole('button', { name: 'Save goal' }))

    expect(goalActions.saveOwnGoalAction).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ targetAmount: 2_000_000 })
    )
  })

  it('deletes only after the second confirmation', async () => {
    const user = userEvent.setup()
    goalActions.deleteOwnGoalAction.mockResolvedValue({ ok: true, data: null })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      within(dialog).getByRole('button', { name: 'Delete goal' })
    )
    expect(goalActions.deleteOwnGoalAction).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Keep it' }))
    await user.click(
      within(dialog).getByRole('button', { name: 'Delete goal' })
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirm delete' })
    )

    expect(goalActions.deleteOwnGoalAction).toHaveBeenCalledWith(42)
    expect(await screen.findByText('No goal yet')).toBeVisible()
  })

  it('reads the goal when the server could not, and offers a retry on failure', async () => {
    goalActions.getOwnGoalAction.mockResolvedValue({
      ok: false,
      status: 500,
      code: 'INTERNAL',
    })
    renderCard(null)

    expect(
      await screen.findByText("Your goal couldn't be loaded.")
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
  })
})

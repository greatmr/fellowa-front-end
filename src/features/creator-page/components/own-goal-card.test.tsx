import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The HTTP boundary is tested in goal-actions.test.ts; the real hooks and
// QueryClient run here, only the server actions are replaced.
const goalActions = vi.hoisted(() => ({
  getOwnGoalAction: vi.fn(),
  saveOwnGoalAction: vi.fn(),
  deleteOwnGoalAction: vi.fn(),
  uploadOwnGoalImageAction: vi.fn(),
  deleteOwnGoalImageAction: vi.fn(),
}))
vi.mock('@/features/creator-page/server/goal-actions', () => goalActions)
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

import type { CreatorGoal } from '@/features/creator-page/types/creator-page'
import { server } from '../../../../test/msw/server'
import { renderWithIntl } from '../../../../test/render'
import { OwnGoalCard } from './own-goal-card'

const goal: CreatorGoal = {
  id: 3,
  title: 'New microphone',
  description: null,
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

const imageUrl = 'https://cdn.fellowa.test/user_file/image/goal/1.jpg'

beforeEach(() => {
  vi.clearAllMocks()
  goalActions.getOwnGoalAction.mockResolvedValue({ ok: true, data: null })
  // The presets are static files of this app, read back to upload.
  server.use(
    http.get(
      '*/goal-presets/:file',
      () =>
        new HttpResponse(new Uint8Array([0xff, 0xd8, 0xff]), {
          headers: { 'content-type': 'image/jpeg' },
        })
    )
  )
})

/** The file a mocked upload action was sent. */
function uploadedFile(call = 0) {
  const form: unknown =
    goalActions.uploadOwnGoalImageAction.mock.calls[call]?.[1]
  return form instanceof FormData ? form.get('image') : null
}

describe('OwnGoalCard (FQ-38, FE-PAGE-05)', () => {
  it('creates a goal from the empty card, sending integer Toman', async () => {
    const user = userEvent.setup()
    const saved = { ...goal, isVisible: true, raisedAmount: 0 }
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: true, data: saved })
    goalActions.getOwnGoalAction.mockResolvedValue({ ok: true, data: saved })
    renderCard({ goal: null })

    await user.click(screen.getByRole('button', { name: 'Create a new goal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Set a goal' })
    await user.type(
      within(dialog).getByLabelText('Goal title'),
      ' New microphone '
    )
    await user.type(
      within(dialog).getByLabelText('Goal amount (Toman)'),
      '5,000,000x'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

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

    await user.click(screen.getByRole('button', { name: 'Create a new goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

    expect(await within(dialog).findByText('Enter a title.')).toBeVisible()
    expect(within(dialog).getByText('Enter the goal amount.')).toBeVisible()
    expect(goalActions.saveOwnGoalAction).not.toHaveBeenCalled()
  })

  it('shows a hidden goal as the empty card, whose button opens the dialog on it', async () => {
    const user = userEvent.setup()
    const hidden = { ...goal, isVisible: false }
    goalActions.saveOwnGoalAction.mockResolvedValue({
      ok: true,
      data: { ...goal, isVisible: true },
    })
    renderCard({ goal: hidden })

    // As the prototype shows an inactive goal (CreatorGoalCard :21-46).
    expect(screen.getByText('No active goal')).toBeVisible()
    expect(screen.queryByRole('progressbar')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Create a new goal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Set a goal' })
    expect(within(dialog).getByLabelText('Goal title')).toHaveValue(
      'New microphone'
    )
    await user.click(within(dialog).getByRole('switch'))
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

    expect(goalActions.saveOwnGoalAction).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ isVisible: true, raisedAmount: 1_250_000 })
    )
  })

  it('shows a visible goal as visitors see it, with the edit control', async () => {
    const user = userEvent.setup()
    renderCard({ goal })

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '25'
    )
    expect(
      screen.getByText('Your one-time support goes straight towards this goal.')
    ).toBeVisible()
    expect(screen.queryByText(/remaining/i)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    expect(
      await screen.findByRole('dialog', { name: 'Set a goal' })
    ).toBeVisible()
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
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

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
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent("That didn't save. Try again.")
    expect(alert).toHaveTextContent(
      'Error details: 500 · INTERNAL_SERVER_ERROR · relation "creator_goal" does not exist'
    )
  })

  it('types in the page direction, with the amount and its unit below and Persian digits accepted', async () => {
    const user = userEvent.setup()
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: true, data: goal })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    const title = within(dialog).getByRole('textbox', { name: 'Goal title' })
    const target = within(dialog).getByRole('textbox', {
      name: 'Goal amount (Toman)',
    })
    // FE-I18N-02: no `dir`, though the prototype's amount fields are `ltr`.
    for (const field of [title, target]) {
      expect(field).not.toHaveAttribute('dir')
    }

    await user.clear(target)
    await user.type(target, '۲۰۰۰۰۰۰')
    expect(target).toHaveValue('2,000,000')
    // The amount below the field, through the one money helper.
    expect(within(dialog).getByText('2,000,000 Toman')).toBeVisible()
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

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
    expect(await screen.findByText('No active goal')).toBeVisible()
  })

  it('creates a goal with a preset image: saves the goal, then uploads the preset as a file', async () => {
    const user = userEvent.setup()
    const saved = { ...goal, isVisible: true, raisedAmount: 0 }
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: true, data: saved })
    goalActions.uploadOwnGoalImageAction.mockResolvedValue({
      ok: true,
      data: { ...saved, imageUrl },
    })
    goalActions.getOwnGoalAction.mockResolvedValue({
      ok: true,
      data: { ...saved, imageUrl },
    })
    renderCard({ goal: null })

    await user.click(screen.getByRole('button', { name: 'Create a new goal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Set a goal' })
    await user.type(
      within(dialog).getByLabelText('Goal title'),
      'New microphone'
    )
    await user.type(
      within(dialog).getByLabelText('Goal amount (Toman)'),
      '5000000'
    )
    const preset = within(dialog).getByRole('button', {
      name: 'Studio microphone',
    })
    await user.click(preset)
    expect(preset).toHaveAttribute('aria-pressed', 'true')
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(goalActions.saveOwnGoalAction).toHaveBeenCalledTimes(1)
    expect(
      goalActions.saveOwnGoalAction.mock.invocationCallOrder[0]
    ).toBeLessThan(
      goalActions.uploadOwnGoalImageAction.mock.invocationCallOrder[0] ?? 0
    )
    const file = uploadedFile()
    expect(file).toBeInstanceOf(File)
    expect(file).toEqual(
      expect.objectContaining({ name: 'goal-mic.jpg', type: 'image/jpeg' })
    )
    expect(document.querySelector(`img[src="${imageUrl}"]`)).not.toBeNull()
  })

  it('uploads a picked file only on save, and Cancel discards it', async () => {
    const user = userEvent.setup()
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    const input = dialog.querySelector('input[type="file"]')
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input')
    await user.upload(
      input,
      new File(['png'], 'mine.png', { type: 'image/png' })
    )
    expect(
      within(dialog).getByRole('img', { name: 'Goal image preview' })
    ).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(goalActions.uploadOwnGoalImageAction).not.toHaveBeenCalled()
    expect(goalActions.saveOwnGoalAction).not.toHaveBeenCalled()
  })

  it('refuses a picked file of another type before it is sent', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    const input = dialog.querySelector('input[type="file"]')
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input')
    await user.upload(
      input,
      new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })
    )

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Only JPG, PNG, WebP or GIF images are accepted.'
    )
    expect(
      within(dialog).queryByRole('img', { name: 'Goal image preview' })
    ).toBeNull()
  })

  it('removes the image without re-saving an unchanged goal', async () => {
    const user = userEvent.setup()
    goalActions.deleteOwnGoalImageAction.mockResolvedValue({
      ok: true,
      data: goal,
    })
    renderCard({ goal: { ...goal, imageUrl } })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      within(dialog).getByRole('button', { name: 'Remove image' })
    )
    expect(
      within(dialog).queryByRole('img', { name: 'Goal image preview' })
    ).toBeNull()
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

    await vi.waitFor(() =>
      expect(goalActions.deleteOwnGoalImageAction).toHaveBeenCalledWith(42)
    )
    expect(goalActions.saveOwnGoalAction).not.toHaveBeenCalled()
  })

  it('says the goal saved when the image then fails, and keeps the dialog open', async () => {
    const user = userEvent.setup()
    goalActions.saveOwnGoalAction.mockResolvedValue({ ok: true, data: goal })
    goalActions.uploadOwnGoalImageAction.mockResolvedValue({
      ok: false,
      status: 413,
      code: 'UPLOAD_TOO_LARGE',
    })
    renderCard({ goal })

    await user.click(screen.getByRole('button', { name: 'Edit goal' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('switch'))
    await user.click(
      within(dialog).getByRole('button', { name: 'Camera and lens' })
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Save and activate goal' })
    )

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The image is larger than 10 MB.'
    )
    expect(toast.success).toHaveBeenCalledWith(
      "Your goal is saved, but its image isn't."
    )
    expect(screen.getByRole('dialog')).toBeVisible()
    expect(
      within(dialog).getByRole('button', { name: 'Camera and lens' })
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the goal image as a banner, and hides it if it fails to load', () => {
    renderCard({ goal: { ...goal, imageUrl } })

    const banner = document.querySelector(`img[src="${imageUrl}"]`)
    if (!banner) throw new Error('no banner')
    fireEvent.error(banner)

    expect(document.querySelector(`img[src="${imageUrl}"]`)).toBeNull()
    expect(screen.getByText('New microphone')).toBeVisible()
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

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { CreatorGoal } from '@/features/creator-page/types/creator-page'

import { renderWithIntl } from '../../../../test/render'
import { SupportCard } from './support-card'

const renderCard = (locale: 'en' | 'fa' = 'en') =>
  renderWithIntl(<SupportCard name="Dana" />, { locale, strict: true })

const amount = () => screen.getByLabelText('Amount to support Dana')

describe('SupportCard (FQ-39)', () => {
  it('keeps digits only, grouped as typed, with the amount and its unit below', async () => {
    const user = userEvent.setup()
    renderCard()

    await user.type(amount(), '0a1-5x0000')

    expect(amount()).toHaveValue('150,000')
    // An amount follows the page; the unit is a sibling, never an overlay.
    expect(amount()).not.toHaveAttribute('dir')
    expect(screen.getByText('150,000 Toman')).toBeInTheDocument()
  })

  it('fills the field from a preset chip and marks it pressed', async () => {
    const user = userEvent.setup()
    renderCard()

    const chip = screen.getByRole('button', { name: '50,000 Toman' })
    await user.click(chip)

    expect(amount()).toHaveValue('50,000')
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByRole('button', { name: '30,000 Toman' })
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('never lets payment start: the button is disabled, coming soon', async () => {
    const user = userEvent.setup()
    renderCard()

    expect(
      screen.getByRole('button', { name: 'Pay and support' })
    ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '300,000 Toman' }))

    // From 5,000 Toman the button names the amount, as designed.
    const pay = screen.getByRole('button', { name: 'Pay 300,000 Toman' })
    expect(pay).toBeDisabled()
    expect(pay).toHaveAccessibleDescription(
      'One-time support payments are coming soon.'
    )
  })

  it('names the visible goal while it is open, and not once it is reached', () => {
    const goal: CreatorGoal = {
      id: 1,
      title: 'A new microphone',
      description: null,
      targetAmount: 20_000_000,
      raisedAmount: 5_000_000,
      isVisible: true,
      imageUrl: null,
      updatedAt: '2026-12-05T10:00:00.000Z',
    }
    const { unmount } = renderWithIntl(
      <SupportCard name="Dana" goal={goal} />,
      {
        locale: 'en',
        strict: true,
      }
    )
    expect(
      screen.getByText('Towards the goal: A new microphone (25%)')
    ).toBeInTheDocument()
    unmount()

    renderWithIntl(
      <SupportCard
        name="Dana"
        goal={{ ...goal, raisedAmount: goal.targetAmount }}
      />,
      { locale: 'en', strict: true }
    )
    expect(screen.queryByText(/Towards the goal/)).toBeNull()
    expect(
      screen.getByText('Any amount, no membership needed')
    ).toBeInTheDocument()
  })

  it('accepts Persian digits and shows Persian figures in fa', async () => {
    const user = userEvent.setup()
    renderCard('fa')

    await user.type(screen.getByLabelText('مبلغ حمایت از Dana'), '۲۵۰۰۰')

    expect(screen.getByLabelText('مبلغ حمایت از Dana')).toHaveValue('۲۵٬۰۰۰')
  })
})

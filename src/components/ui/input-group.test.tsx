import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'

describe('InputGroup', () => {
  it('keeps the addon a sibling of the input, after it, and focuses the input from it', async () => {
    const user = userEvent.setup()
    render(
      <InputGroup>
        <InputGroupInput aria-label="Amount" />
        <InputGroupAddon align="inline-end">Toman</InputGroupAddon>
      </InputGroup>
    )
    const input = screen.getByRole('textbox', { name: 'Amount' })
    const addon = screen.getByText('Toman')
    expect(addon.parentElement).toBe(input.parentElement)
    expect(addon).toHaveAttribute('data-align', 'inline-end')
    expect(addon).toHaveClass('order-last', 'pe-3')
    expect(input).toHaveClass('border-0', 'flex-1')

    await user.click(addon)
    expect(input).toHaveFocus()
  })

  it('takes its direction on the group, never on the input', () => {
    render(
      <InputGroup dir="ltr">
        <InputGroupAddon>fellowa.ir/</InputGroupAddon>
        <InputGroupInput aria-label="Username" />
      </InputGroup>
    )
    const input = screen.getByRole('textbox', { name: 'Username' })
    expect(input.closest('[data-slot="input-group"]')).toHaveAttribute(
      'dir',
      'ltr'
    )
    expect(input).not.toHaveAttribute('dir')
  })
})

import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Loading from '@/app/[locale]/loading'
import en from '../../../messages/en.json'
import fa from '../../../messages/fa.json'
import { renderWithIntl } from '../../../test/render'

describe('Global loading', () => {
  it.each([
    { locale: 'fa', label: fa.common.loading },
    { locale: 'en', label: en.common.loading },
  ] as const)(
    'announces one loading status in $locale',
    ({ locale, label }) => {
      renderWithIntl(<Loading />, { locale, strict: true })

      const status = screen.getByRole('status', { name: label })
      expect(screen.getByRole('main')).toContainElement(status)
      expect(screen.getByAltText('')).toHaveAttribute(
        'src',
        '/fellowa-loading.svg'
      )
      expect(screen.queryByRole('img')).not.toBeInTheDocument()
    }
  )
})

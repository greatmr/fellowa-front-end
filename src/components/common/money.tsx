import { useFormatter, useLocale, useTranslations } from 'next-intl'

import { numberWords } from '@/lib/number-words'

/**
 * The one place money becomes text (FE-FND-07). Display only: the amount is
 * integer Toman resolved by the backend, and nothing here computes, scales or
 * rounds it. Persian digits and grouping come from next-intl's formatter for
 * the active locale; the unit and its position come from `common.money`.
 *
 * Both exports work in client components and in non-async server components.
 * An async server component renders `<Money />`.
 */

/**
 * Intl rounds to three fraction digits by default. A non-integer amount would
 * be a contract defect, so it is shown as it arrived rather than rounded away.
 */
const AMOUNT_FORMAT = { maximumFractionDigits: 20 }

/** For a string: an `aria-label`, a toast, plain inline text. */
export function useFormatMoney() {
  const t = useTranslations('common')
  const format = useFormatter()

  return function formatMoney(amountToman: number): string {
    return t.markup('money', {
      amount: format.number(amountToman, AMOUNT_FORMAT),
      unit: (chunks) => chunks,
    })
  }
}

/**
 * The amount spelled out with its unit, under a price field (presentation
 * `TiersView` @ 4de7f73). The same integer as typed; empty when there are no
 * words for it.
 */
export function useMoneyInWords() {
  const t = useTranslations('common')
  const locale = useLocale()

  return function moneyInWords(amountToman: number): string {
    const words = numberWords(amountToman, locale)
    return words
      ? t.markup('money', { amount: words, unit: (chunks) => chunks })
      : ''
  }
}

type MoneyProps = {
  amountToman: number
  /** Styles the unit apart from the figure; the figure inherits from the parent. */
  unitClassName?: string
  /**
   * A deduction: the figure carries a minus sign, isolated left-to-right so
   * the sign stays with it in RTL. Display only.
   */
  negative?: boolean
  /**
   * A change: the figure carries its own sign (`+` or `−`, none for zero),
   * isolated the same way.
   */
  signed?: boolean
}

/** For markup: the same text, with the unit in its own element. */
export function Money({
  amountToman,
  unitClassName,
  negative = false,
  signed = false,
}: MoneyProps) {
  const t = useTranslations('common')
  const format = useFormatter()

  const amount = format.number(
    amountToman,
    signed ? { ...AMOUNT_FORMAT, signDisplay: 'exceptZero' } : AMOUNT_FORMAT
  )

  return t.rich('money', {
    // U+2066 … U+2069: a left-to-right isolate.
    amount: negative
      ? `\u2066\u2212${amount}\u2069`
      : signed
        ? `\u2066${amount}\u2069`
        : amount,
    unit: (chunks) => <span className={unitClassName}>{chunks}</span>,
  })
}

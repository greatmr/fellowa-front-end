const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

/** Persian or Arabic-Indic digits typed on a phone keyboard become Latin. */
export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (d) =>
    String(
      PERSIAN_DIGITS.includes(d)
        ? PERSIAN_DIGITS.indexOf(d)
        : ARABIC_DIGITS.indexOf(d)
    )
  )
}

/**
 * What an amount field keeps of `value`: Latin digits only (Persian and
 * Arabic-Indic converted), no leading zeros, at most `maxDigits`. Reads the
 * input; computes nothing.
 */
export function digitsOnly(value: string, maxDigits: number): string {
  return toLatinDigits(value)
    .replace(/\D/g, '')
    .replace(/^0+/, '')
    .slice(0, maxDigits)
}

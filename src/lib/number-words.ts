/**
 * A whole amount spelled out (presentation `numberToPersianWords` @ 4de7f73).
 * Display only: it reads the digits of the number it is given, three at a
 * time, and computes nothing from it.
 */

type Lexicon = {
  ones: readonly string[]
  /** 10…19, by their second digit. */
  teens: readonly string[]
  tens: readonly string[]
  hundreds: readonly string[]
  /** By group, from the right. */
  scales: readonly string[]
  /** Between the parts of one group. */
  inGroup: (hundred: string, rest: readonly string[]) => string
  betweenGroups: string
}

const FA: Lexicon = {
  ones: ' یک دو سه چهار پنج شش هفت هشت نه'.split(' '),
  teens: 'ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده'.split(
    ' '
  ),
  tens: '  بیست سی چهل پنجاه شصت هفتاد هشتاد نود'.split(' '),
  hundreds: ' صد دویست سیصد چهارصد پانصد ششصد هفتصد هشتصد نهصد'.split(' '),
  scales: ['', 'هزار', 'میلیون', 'میلیارد'],
  inGroup: (hundred, rest) => [hundred, ...rest].filter(Boolean).join(' و '),
  betweenGroups: ' و ',
}

const EN_ONES = ' one two three four five six seven eight nine'.split(' ')

const EN: Lexicon = {
  ones: EN_ONES,
  teens:
    'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
      ' '
    ),
  tens: '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' '),
  hundreds: EN_ONES.map((one) => (one ? `${one} hundred` : '')),
  scales: ['', 'thousand', 'million', 'billion'],
  inGroup: (hundred, rest) =>
    [hundred, rest.join('-')].filter(Boolean).join(' '),
  betweenGroups: ' ',
}

function groupWords(group: string, lexicon: Lexicon): string {
  const [hundred = 0, ten = 0, one = 0] = [...group].map(Number)
  const rest =
    ten === 1 ? [lexicon.teens[one]] : [lexicon.tens[ten], lexicon.ones[one]]
  return lexicon.inGroup(
    lexicon.hundreds[hundred] ?? '',
    rest.filter((word): word is string => Boolean(word))
  )
}

/**
 * Persian for the `fa` locale, English otherwise. Empty for anything that is
 * not a positive whole number up to the billions.
 */
export function numberWords(amount: number, locale: string): string {
  const digits = String(amount)
  if (!/^[1-9]\d{0,11}$/.test(digits)) return ''
  const lexicon = locale === 'fa' ? FA : EN
  const padded = digits.padStart(Math.ceil(digits.length / 3) * 3, '0')
  const groups = padded.match(/\d{3}/g) ?? []
  return groups
    .flatMap((group, index) => {
      const words = groupWords(group, lexicon)
      if (!words) return []
      const scale = lexicon.scales[groups.length - 1 - index]
      return [scale ? `${words} ${scale}` : words]
    })
    .join(lexicon.betweenGroups)
}

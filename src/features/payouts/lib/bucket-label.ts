/**
 * How a chart bucket is labelled. Buckets are drawn in the back-end's time
 * zone (`Asia/Tehran`) and a month bucket is a Gregorian month ([PROP]
 * BE-PAY-11, BE-SUBS-16), so it is labelled by its start date in the locale's
 * calendar — never by a Jalali month name, which would not cover the same
 * days.
 */
export const BUCKET_LABEL_FORMAT = {
  day: { weekday: 'narrow' },
  week: { day: 'numeric', month: 'short' },
  month: { day: 'numeric', month: 'short' },
} as const satisfies Record<
  'day' | 'week' | 'month',
  Intl.DateTimeFormatOptions
>

'use client'

import { useEffect, useState } from 'react'

/** Search typing reaches the server this long after the last keystroke. */
export const SEARCH_DEBOUNCE_MS = 300

/** `value`, once it has stopped changing for `delayMs`. */
export function useDebouncedValue<T>(
  value: T,
  delayMs: number = SEARCH_DEBOUNCE_MS
): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return settled
}

'use client'

import { useSyncExternalStore } from 'react'

import type { CheckoutHint } from '@/features/checkout/types/checkout'

/**
 * Where "try again" goes after the gateway: the redirect to the result page
 * carries only `?result=` (back-end `paymentResultUrl`), so the plan being
 * paid is remembered here, in this tab, just before leaving. Two ids, for a
 * link only: never a token, an amount or a status, and nothing is decided
 * from it.
 */
const KEY = 'fellowa.checkout'

export function rememberCheckout(hint: CheckoutHint): void {
  try {
    window.sessionStorage.setItem(KEY, `${hint.creatorId}:${hint.tierId}`)
  } catch {
    // Storage blocked: "try again" falls back to the explore page.
  }
}

function read(): string | null {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

const subscribe = () => () => undefined

export function useCheckoutHint(): CheckoutHint | null {
  const raw = useSyncExternalStore(subscribe, read, () => null)
  const match = raw ? /^([1-9][0-9]{0,9}):([1-9][0-9]{0,9})$/.exec(raw) : null
  return match
    ? { creatorId: Number(match[1]), tierId: Number(match[2]) }
    : null
}

export function checkoutHref(hint: CheckoutHint) {
  return {
    pathname: '/checkout',
    query: { creator: String(hint.creatorId), tier: String(hint.tierId) },
  } as const
}

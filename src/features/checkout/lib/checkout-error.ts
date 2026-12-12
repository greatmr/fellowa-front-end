import type { ApiError } from '@/lib/api/errors'

/** The message key (under `checkout.errors`) for a refused payment request. */
export function checkoutErrorKey(error: ApiError) {
  switch (error.code) {
    case 'PAYOUTS_ALREADY_MEMBER':
      return 'alreadyMember'
    case 'PAYOUTS_PAYMENT_PENDING':
      return 'paymentPending'
    case 'PAYOUTS_TIER_FULL':
      return 'tierFull'
    case 'PAYOUTS_TIER_UNAVAILABLE':
      return 'tierUnavailable'
    case 'SUB_MEMBERSHIP_BLOCKED':
      return 'blocked'
    case 'PAYOUTS_OWN_TIER':
      return 'ownTier'
    case 'INTEGRATION_NOT_CONFIGURED':
      return 'notConfigured'
    case 'SESSION_EXPIRED':
    case 'SESSION_CHANGED':
      return 'session'
    default:
      return 'generic'
  }
}

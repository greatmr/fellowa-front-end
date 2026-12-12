import { ShieldAlert, ShoppingCart } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { CheckoutForm } from '@/features/checkout/components/checkout-form'
import { CheckoutNotice } from '@/features/checkout/components/checkout-notice'
import { tierParamSchema } from '@/features/checkout/schemas/checkout'
import { creatorIdOf } from '@/features/checkout/lib/creator-id'
import { loadCheckoutTarget } from '@/features/creator-page/server'
import { viewsOwnPage } from '@/features/creator-page/server/views-own-page'

/**
 * `/checkout?creator=<page id>&tier=<tier id>` (FE-PAY-01): one monthly plan.
 * The page and plan come from the public reads, never from the link: a link
 * that names no listed plan is the design's "nothing to pay" notice, and the
 * visitor's own page is the self-support notice (one shared self-interaction
 * guard; the backend refuses it too, `PAYOUTS_OWN_TIER`).
 */
export async function CheckoutPage({
  viewerId,
  creator,
  tier,
}: {
  viewerId: number
  creator: string | string[] | undefined
  tier: string | string[] | undefined
}) {
  const t = await getTranslations('checkout')
  const creatorId = creatorIdOf(creator)
  const tierId = tierParamSchema.safeParse(tier)

  if (creatorId !== null && (await viewsOwnPage(creatorId))) {
    return (
      <CheckoutNotice
        icon={<ShieldAlert aria-hidden className="size-7" strokeWidth={1.7} />}
        tileClassName="bg-amber-50 text-amber-500 dark:bg-amber-500/15"
        title={t('self.title')}
        body={t('self.body')}
        href="/me"
        action={t('self.back')}
        variant="outline"
      />
    )
  }

  const target =
    creatorId !== null && tierId.success
      ? await loadCheckoutTarget(creatorId, tierId.data)
      : null

  if (!target) {
    return (
      <CheckoutNotice
        icon={<ShoppingCart aria-hidden className="size-7" strokeWidth={1.6} />}
        tileClassName="bg-ink-100 text-mist dark:bg-white/10"
        title={t('empty.title')}
        body={t('empty.body')}
        href="/explore"
        action={t('empty.discover')}
        variant="default"
      />
    )
  }

  return (
    <CheckoutForm
      viewerId={viewerId}
      creator={target.creator}
      tier={{
        id: target.tier.id,
        title: target.tier.title,
        priceToman: target.tier.priceToman,
        benefits: target.tier.benefits,
      }}
    />
  )
}

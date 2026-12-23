import { useTranslations } from 'next-intl'

import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** One plan card's shape (`TierCard`): cover band, name, price, a line, perks. */
function TierCardSkeleton() {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-md border bg-card shadow-xs">
      <Skeleton className="h-32 w-full rounded-none" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-3.5 w-full" />
        <div className="mt-2 space-y-2 border-t pt-3">
          <Skeleton className="h-3.5 w-5/6" />
          <Skeleton className="h-3.5 w-4/6" />
          <Skeleton className="h-3.5 w-3/6" />
        </div>
        <div className="mt-3 flex items-center justify-between border-t pt-3">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
    </div>
  )
}

/** The plans list while it loads: the same three-column grid as the cards. */
export function TierListSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div
      role="status"
      aria-label={tCommon('loading')}
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      <TierCardSkeleton />
      <TierCardSkeleton />
      <TierCardSkeleton />
    </div>
  )
}

/**
 * The builder while an existing plan loads (`GET /tire/:id`): back button and
 * title, the form cards on one side, the preview card on the other.
 */
export function TierBuilderSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div role="status" aria-label={tCommon('loading')} className="space-y-6">
      <div className="flex items-center gap-4 border-b pb-5">
        <Skeleton className="h-10 w-36" />
        <Skeleton className="h-6 w-56" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="gap-5 p-6 sm:p-7">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </Card>
          <Card className="gap-5 p-6 sm:p-7">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </Card>
          <Card className="gap-4 p-6 sm:p-7">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </Card>
        </div>
        <div className="lg:col-span-5">
          <Card className="gap-4 p-5">
            <Skeleton className="h-5 w-40" />
            <TierCardSkeleton />
          </Card>
        </div>
      </div>
    </div>
  )
}

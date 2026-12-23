import { useTranslations } from 'next-intl'

import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** One table row of the posts list: checkbox, title with thumb, columns. */
function PostRowSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b px-4 py-3.5 last:border-b-0">
      <Skeleton className="size-4 shrink-0" />
      <Skeleton className="size-10 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="hidden h-5 w-16 sm:block" />
      <Skeleton className="hidden h-5 w-20 md:block" />
      <Skeleton className="size-8 shrink-0" />
    </div>
  )
}

/** The posts list while it loads: the tab strip, then the table's rows. */
export function PostListSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div role="status" aria-label={tCommon('loading')} className="space-y-4">
      <div className="flex gap-2">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="overflow-hidden rounded-md border bg-card shadow-2xs">
        <div className="border-b bg-muted/50 px-4 py-3.5">
          <Skeleton className="h-4 w-40" />
        </div>
        <PostRowSkeleton />
        <PostRowSkeleton />
        <PostRowSkeleton />
        <PostRowSkeleton />
        <PostRowSkeleton />
      </div>
    </div>
  )
}

/**
 * The composer while an existing post loads (`GET /content/:id`): back
 * button and heading, title and editor and the block card on one side, the
 * access and publish card on the other.
 */
export function PostComposerSkeleton() {
  const tCommon = useTranslations('common')
  return (
    <div role="status" aria-label={tCommon('loading')} className="space-y-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-8" />
        <Skeleton className="h-7 w-40" />
      </div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="grid min-w-0 flex-1 gap-6">
          <Skeleton className="h-10 w-2/3" />
          <Card className="gap-3 p-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-52 w-full" />
          </Card>
          <Card className="gap-4 p-5">
            <Skeleton className="h-5 w-40" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          </Card>
        </div>
        <aside className="min-w-0 lg:w-75 lg:shrink-0">
          <Card className="gap-4 p-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </Card>
        </aside>
      </div>
    </div>
  )
}

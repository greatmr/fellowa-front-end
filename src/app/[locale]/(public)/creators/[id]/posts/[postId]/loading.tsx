import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * The reader while the server reads the post for its viewer: back link, the
 * header (title, byline, date) and the body lines inside the same card.
 * No text here: a route loading file cannot read translations.
 */
export default function Loading() {
  return (
    <div className="mx-auto max-w-public px-4 py-8 sm:px-6 sm:py-10">
      <div aria-busy className="mx-auto grid max-w-2xl gap-4">
        <Skeleton className="h-5 w-32" />
        <Card className="gap-0 overflow-hidden p-0">
          <div className="grid gap-3 px-5 pt-5">
            <Skeleton className="h-8 w-3/4" />
            <div className="flex items-center gap-2">
              <Skeleton className="size-7 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-3.5 w-24" />
          </div>
          <div className="grid gap-2.5 px-5 pt-5 pb-5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-2 h-56 w-full" />
          </div>
        </Card>
      </div>
    </div>
  )
}

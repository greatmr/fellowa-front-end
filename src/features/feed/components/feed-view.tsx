'use client'

import { CompassIcon, LayersIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CreatorPostCard } from '@/features/creator-page/components/creator-post-card'
import { postReaderUrl, publicPageAddress } from '@/features/dashboard'
import { useFeedQuery } from '@/features/feed/api/feed-hooks'
import type { FeedPost, FeedScope } from '@/features/feed/types/feed'
import { Link } from '@/i18n/navigation'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'

const TABS = ['all', 'memberships'] as const satisfies readonly FeedScope[]
const TYPE_FILTERS = [
  'all',
  'video',
  'audio',
  'gallery',
  'article',
  'poll',
  'attachment',
  'locked',
] as const
type TypeFilter = (typeof TYPE_FILTERS)[number]

/**
 * Narrows what is already loaded, by what the server said each post holds.
 * `locked` is the access level; the rest read the post's type. It never
 * decides access.
 */
function matches(item: FeedPost, filter: TypeFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'locked':
      return item.post.access !== 'FULL'
    case 'video':
    case 'audio':
    case 'poll':
      return item.type === filter
    case 'gallery':
      return item.type === 'image'
    case 'article':
      return item.type === 'text' || item.type === 'link'
    case 'attachment':
      return item.hasAttachment
  }
}

/**
 * The feed (FE-FEED-01; presentation `FeedView` :1-275 @ a20b536) over
 * `GET /feed` (BE-FEED-01): the «خانه» and «عضویت‌های من» tabs, the post-type
 * chips and the stream of posts through the one access projection, locked
 * ones as the server cut them. Not built: the saved tab and its bookmark, hide
 * and restore, comments and likes (FQ-50, FQ-40: no contract), the tab count
 * (no count route).
 */
export function FeedView({ viewerId }: { viewerId: number }) {
  const t = useTranslations('feed')
  const [scope, setScope] = useState<FeedScope>('all')
  const [filter, setFilter] = useState<TypeFilter>('all')
  const feed = useFeedQuery(viewerId, scope)

  const items = feed.data?.pages.flatMap((page) => page.items) ?? []
  const authors = Object.assign(
    {},
    ...(feed.data?.pages.map((page) => page.authors) ?? [])
  )
  const shown = items.filter((item) => matches(item, filter))

  return (
    <div className="mx-auto max-w-160 pb-16">
      <div
        role="tablist"
        aria-label={t('tabsLabel')}
        className="flex items-center gap-6 border-b"
      >
        {TABS.map((tab) => {
          const active = scope === tab
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setScope(tab)}
              className={cn(
                '-mb-px cursor-pointer border-b-2 pt-2 pb-3 text-body whitespace-nowrap transition-colors',
                active
                  ? 'border-foreground font-bold text-foreground'
                  : 'border-transparent font-medium text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`tabs.${tab}`)}
            </button>
          )
        })}
      </div>

      <div
        role="group"
        aria-label={t('typesLabel')}
        className="mt-4 no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {TYPE_FILTERS.map((type) => (
          <Button
            key={type}
            type="button"
            size="sm"
            variant={filter === type ? 'inverse' : 'outline'}
            aria-pressed={filter === type}
            onClick={() => setFilter(type)}
            className="h-8 shrink-0 px-3"
          >
            {t(`types.${type}`)}
          </Button>
        ))}
      </div>

      {feed.isPending ? (
        <div className="mt-6 grid gap-4" aria-label={t('loading')}>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-md" />
          ))}
        </div>
      ) : feed.isError && items.length === 0 ? (
        <div className="mt-6">
          <ErrorState
            title={t('errorTitle')}
            action={
              <Button variant="outline" onClick={() => feed.refetch()}>
                {t('retry')}
              </Button>
            }
          />
        </div>
      ) : shown.length === 0 && !feed.hasNextPage ? (
        <div className="mt-6">
          <EmptyState
            icon={scope === 'memberships' ? <LayersIcon /> : <CompassIcon />}
            title={t(
              filter !== 'all'
                ? 'empty.typeTitle'
                : scope === 'memberships'
                  ? 'empty.membershipsTitle'
                  : 'empty.homeTitle'
            )}
            description={t(filter !== 'all' ? 'empty.typeBody' : 'empty.body')}
            action={
              filter !== 'all' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFilter('all')}
                >
                  {t('empty.showAll')}
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href="/explore">{t('empty.explore')}</Link>
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="mt-2">
          {shown.map((item) => {
            const author = authors[item.creatorId] ?? {
              name: '',
              initial: '',
              avatarUrl: null,
            }
            const page = publicPageAddress(
              env.NEXT_PUBLIC_APP_URL,
              item.creatorId
            )
            return (
              <div key={item.post.id} className="mt-4">
                <CreatorPostCard
                  post={item.post}
                  creatorId={item.creatorId}
                  author={author}
                  shareUrl={postReaderUrl(page.url, item.post.id)}
                  gateHref={`/creators/${item.creatorId}?tab=tiers`}
                />
              </div>
            )
          })}

          {feed.hasNextPage ? (
            <div className="mt-6 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                disabled={feed.isFetchingNextPage}
                onClick={() => feed.fetchNextPage()}
              >
                {t('loadMore')}
              </Button>
            </div>
          ) : (
            <div className="mt-8 flex flex-col items-center gap-3 border-t pt-8 text-center">
              <p className="text-body-sm font-medium text-muted-foreground">
                {t('end')}
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href="/explore">{t('endExplore')}</Link>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

'use client'

import { FileTextIcon, SearchIcon, XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useCreatorPostsQuery } from '@/features/creator-page/api/creator-page-hooks'
import {
  CreatorPostCard,
  type PostAuthor,
} from '@/features/creator-page/components/creator-post-card'
import type {
  CreatorListSource,
  CreatorPostLink,
} from '@/features/creator-page/lib/sources'
import type {
  CreatorPost,
  CreatorPostPage,
} from '@/features/creator-page/types/creator-page'
import { htmlToSearchText } from '@/lib/post-body'

const filters = ['all', 'free', 'members'] as const
type PostFilter = (typeof filters)[number]

/**
 * The filter reads only the level the server sent for each loaded post:
 * FULL is free for everyone, PARTIAL and TEASER are for members. It never
 * decides access; it only narrows what is already on screen.
 */
function matches(post: CreatorPost, filter: PostFilter) {
  if (filter === 'free') return post.access === 'FULL'
  if (filter === 'members') return post.access !== 'FULL'
  return true
}

/**
 * What the search matches (presentation :566-575 @ af4966f): the title and
 * the text the card already shows — FULL's body, PARTIAL's opening, TEASER's
 * preview — so a search can never find words a visitor cannot read. An html
 * body is matched on its text, never its markup.
 */
function searchableText(post: CreatorPost): string {
  const body =
    post.access === 'TEASER'
      ? (post.textPreview ?? '')
      : post.body === null
        ? ''
        : post.body.format === 'plain'
          ? post.body.text
          : htmlToSearchText(post.body.html)
  return `${post.title}\n${body}`.toLocaleLowerCase()
}

/**
 * The Posts tab (presentation `CreatorProfileView` :792-1029 @ d843c3b) over
 * `GET /landing/creators/:id/posts` (Q-51), or the owner's preview over
 * `GET /landing/me/page/posts` (`source`, BE-LAND-10), page by page. The
 * filter and the search (FE-PAGE-06) work on the posts loaded so far, on the
 * client, and say so when they find none while more remain.
 */
export function CreatorPostList({
  creatorId,
  firstPage,
  author,
  source = 'public',
  postLink = 'reader',
}: {
  creatorId: number
  firstPage: CreatorPostPage
  author: PostAuthor
  source?: CreatorListSource
  postLink?: CreatorPostLink
}) {
  const t = useTranslations('creatorPage')
  const [filter, setFilter] = useState<PostFilter>('all')
  const [search, setSearch] = useState('')
  const query = useCreatorPostsQuery(creatorId, firstPage, source)

  // Offset pages: a post published between two reads repeats one (kept
  // once here); one removed between reads is skipped until the next refetch.
  const posts = [
    ...new Map(
      (query.data?.pages ?? [firstPage])
        .flatMap((page) => page.items)
        .map((post) => [post.id, post])
    ).values(),
  ]
  const term = search.trim().toLocaleLowerCase()
  const shown = posts.filter(
    (post) =>
      matches(post, filter) &&
      (term === '' || searchableText(post).includes(term))
  )
  const showAll = () => {
    setFilter('all')
    setSearch('')
  }

  if (posts.length === 0 && !query.hasNextPage) {
    return <EmptyState icon={<FileTextIcon />} title={t('emptyPosts')} />
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label={t('posts.filterLabel')}
            className="flex items-center gap-1.5 rounded-md bg-muted p-1"
          >
            {filters.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className="rounded-md px-3 py-1 text-label font-bold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs motion-reduce:transition-none"
              >
                {t(`posts.${key}`)}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:max-w-60">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t('posts.searchLabel')}
              placeholder={t('posts.searchPlaceholder')}
              className="h-9 bg-background ps-9 pe-9"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={t('posts.clearSearch')}
                className="absolute inset-y-0 end-3 my-auto flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <XIcon aria-hidden className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>
        <span aria-live="polite" className="text-label text-muted-foreground">
          {t('posts.showing', { count: shown.length, loaded: posts.length })}
        </span>
      </div>

      {shown.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <FileTextIcon
            aria-hidden
            className="size-10 text-muted-foreground"
            strokeWidth={1.5}
          />
          <p className="text-body font-semibold text-foreground">
            {term === '' ? t('posts.emptyFilter') : t('posts.emptySearch')}
          </p>
          <Button variant="outline" size="sm" onClick={showAll}>
            {t('posts.showAll')}
          </Button>
        </Card>
      ) : (
        <ul className="grid gap-6">
          {shown.map((post) => (
            <li key={post.id}>
              <CreatorPostCard
                post={post}
                creatorId={creatorId}
                author={author}
                link={postLink}
              />
            </li>
          ))}
        </ul>
      )}

      {query.isFetchNextPageError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 text-body-sm text-muted-foreground"
        >
          {t('posts.loadFailed')}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.fetchNextPage()}
          >
            {t('posts.retry')}
          </Button>
        </div>
      ) : query.hasNextPage ? (
        <Button
          variant="outline"
          className="justify-self-center"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage
            ? t('posts.loadingMore')
            : t('posts.loadMore')}
        </Button>
      ) : null}
    </div>
  )
}

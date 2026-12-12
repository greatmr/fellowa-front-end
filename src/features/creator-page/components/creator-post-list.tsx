'use client'

import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'

import { SearchIcon } from '@/components/icons/app-icons'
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
import { postReaderUrl } from '@/features/dashboard'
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
 * The Posts tab (presentation `CreatorProfileView` :1436-1800 @ af4966f) over
 * `GET /landing/creators/:id/posts` (Q-51), or the owner's preview over
 * `GET /landing/me/page/posts` (`source`, BE-LAND-10), page by page. The
 * toolbar (filter and search, FE-PAGE-06) shows once there is a post and
 * works on the posts loaded so far, on the client. `empty` is what the tab
 * shows with no post at all (the owner's and the visitor's versions differ);
 * `action` sits beside the search (the owner's «create post», owner
 * 2026-12-06 item 5). The prototype holds every post at once; the API pages
 * them, hence «load more».
 */
export function CreatorPostList({
  creatorId,
  firstPage,
  author,
  source = 'public',
  postLink = 'reader',
  shareBase = null,
  empty = null,
  action = null,
}: {
  creatorId: number
  firstPage: CreatorPostPage
  author: PostAuthor
  source?: CreatorListSource
  postLink?: CreatorPostLink
  /** The page's absolute `/creators/:id` address; `null`: no share button. */
  shareBase?: string | null
  empty?: ReactNode
  action?: ReactNode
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

  if (posts.length === 0 && !query.hasNextPage) return empty

  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label={t('posts.filterLabel')}
          className="inline-flex items-center gap-1 self-start rounded-md border bg-card p-1 dark:bg-ink-800/60"
        >
          {filters.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className="rounded-sm px-3 py-1 text-label font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-inverse aria-pressed:text-inverse-foreground motion-reduce:transition-none"
            >
              {t(`posts.${key}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-1 items-center gap-2 sm:max-w-fit">
          <div className="relative flex-1 sm:w-57.5 sm:flex-none">
            <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-400" />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t('posts.searchLabel')}
              placeholder={t('posts.searchPlaceholder')}
              className="h-9 border-input bg-card ps-9 pe-3 text-label md:text-label"
            />
          </div>
          {action}
        </div>
      </div>

      {shown.length === 0 ? (
        <Card className="flex flex-col items-center gap-0 px-6 py-12 text-center shadow-none">
          <span className="flex size-11 items-center justify-center rounded-md bg-ink-900/5 text-muted-foreground dark:bg-white/6">
            <SearchIcon className="size-5" />
          </span>
          <p className="mt-3.5 text-[0.90625rem] font-bold text-foreground">
            {t('posts.emptyFiltered')}
          </p>
          <p className="mt-1 max-w-xs text-label leading-relaxed text-muted-foreground">
            {t('posts.emptyFilteredHint')}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={showAll}
          >
            {t('posts.showAll')}
          </Button>
        </Card>
      ) : (
        <ul className="grid gap-4">
          {shown.map((post) => (
            <li key={post.id}>
              <CreatorPostCard
                post={post}
                creatorId={creatorId}
                author={author}
                link={postLink}
                shareUrl={postReaderUrl(shareBase, post.id)}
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

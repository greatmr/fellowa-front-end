'use client'

import {
  ChevronRightIcon,
  SearchIcon,
  SearchXIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useExploreCreatorsQuery } from '@/features/explore/api/explore-hooks'
import { CreatorCard } from '@/features/explore/components/creator-card'
import { MAX_ALIAS_SEARCH_LENGTH } from '@/features/explore/schemas/creator'
import type {
  ExploreCategory,
  ExploreCreator,
} from '@/features/explore/types/creator'

const SEARCH_DEBOUNCE_MS = 300

/**
 * Write a filter to the URL without a server round-trip: Next's
 * `useSearchParams` follows `history.replaceState`, so the query re-keys
 * while the route stays put.
 */
function replaceSearchParams(changes: Record<'q' | 'category', string | null>) {
  const url = new URL(window.location.href)
  for (const [name, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(name, value)
    else url.searchParams.delete(name)
  }
  window.history.replaceState(window.history.state, '', url)
}

/** Offset pages can overlap when rankings shift between requests. */
function uniqueById(items: ExploreCreator[]) {
  const seen = new Set<number>()
  return items.filter((item) => !seen.has(item.id) && seen.add(item.id))
}

/**
 * Explore (FE-EXPL-01; presentation `ExploreView` @ dc8467f), shared by the
 * signed-in explore and the public one. Ranked list by default, alias
 * search via `?q=`, category chips via `?category=` (BE-LAND-07/08). The
 * interests card is not ported (FQ-4). `viewerId` null is the anonymous list.
 */
export function ExploreView({
  viewerId,
  categories,
  heading,
}: {
  viewerId: number | null
  categories: ExploreCategory[]
  heading: ReactNode
}) {
  const t = useTranslations('explore')
  const searchParams = useSearchParams()
  const alias = (searchParams.get('q') ?? '')
    .trim()
    .slice(0, MAX_ALIAS_SEARCH_LENGTH)
  const requestedCategory = Number(searchParams.get('category'))
  // Only a category the backend listed is honoured; anything else is "all".
  const categoryId = categories.some((c) => c.id === requestedCategory)
    ? requestedCategory
    : null
  const [draft, setDraft] = useState(alias)
  const [syncedAlias, setSyncedAlias] = useState(alias)
  const strip = useRef<HTMLDivElement>(null)

  // The URL is the source of truth for the search, so it survives a reload.
  // When it changes from outside (Back, the sidebar link), the box follows it
  // instead of writing the old text back.
  if (alias !== syncedAlias) {
    setSyncedAlias(alias)
    if (draft.trim() !== alias) setDraft(alias)
  }

  useEffect(() => {
    const next = draft.trim()
    if (next === alias) return
    const timer = setTimeout(
      () =>
        replaceSearchParams({
          q: next || null,
          category: searchParams.get('category'),
        }),
      SEARCH_DEBOUNCE_MS
    )
    return () => clearTimeout(timer)
  }, [alias, draft, searchParams])

  const creators = useExploreCreatorsQuery(viewerId, alias, categoryId)
  const items = uniqueById(
    creators.data?.pages.flatMap((page) => page.items) ?? []
  )
  const categoryTitle = (id: number | null) =>
    categories.find((c) => c.id === id)?.title ?? null

  function selectCategory(id: number | null) {
    replaceSearchParams({
      q: alias || null,
      category: id === null ? null : String(id),
    })
  }

  /** The design's «more topics» button: one step along the strip, toward its end. */
  function scrollCategories() {
    const node = strip.current
    if (!node) return
    const toward = getComputedStyle(node).direction === 'rtl' ? -1 : 1
    node.scrollBy({ left: toward * 240, behavior: 'smooth' })
  }

  function clearFilters() {
    setDraft('')
    replaceSearchParams({ q: null, category: null })
  }

  return (
    <>
      {heading}
      <div className="mx-auto max-w-130">
        <div className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-ink-400"
          />
          <Input
            type="search"
            value={draft}
            maxLength={MAX_ALIAS_SEARCH_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            aria-label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            className="bg-ink-50/75 ps-10 pe-9 focus:bg-card dark:bg-ink-800/80 dark:focus:bg-ink-800"
          />
          {draft ? (
            <button
              type="button"
              onClick={() => setDraft('')}
              aria-label={t('clearSearch')}
              className="absolute inset-y-0 end-2.5 my-auto flex size-6 items-center justify-center rounded-sm text-ink-400 hover:bg-ink-900/5 hover:text-ink-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <XIcon aria-hidden className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {categories.length > 0 ? (
        <div className="mt-5 flex items-center gap-2">
          <div
            ref={strip}
            role="group"
            aria-label={t('categoriesLabel')}
            className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto py-0.5"
          >
            {[{ id: null, title: t('allCategories') }, ...categories].map(
              (category) => {
                const selected = category.id === categoryId
                return (
                  <Button
                    key={category.id ?? 'all'}
                    type="button"
                    size="sm"
                    variant={selected ? 'inverse' : 'outline'}
                    aria-pressed={selected}
                    onClick={() => selectCategory(category.id)}
                    className="shrink-0"
                  >
                    {category.title}
                  </Button>
                )
              }
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('moreCategories')}
            onClick={scrollCategories}
            className="hidden sm:flex"
          >
            <ChevronRightIcon aria-hidden className="rtl:rotate-180" />
          </Button>
        </div>
      ) : null}

      <div
        className="mt-5"
        aria-busy={creators.isPending || creators.isFetchingNextPage}
      >
        {creators.isPending ? (
          <ul
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-label={t('loading')}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <Skeleton className="h-52 rounded-md" />
              </li>
            ))}
          </ul>
        ) : creators.isError && items.length === 0 ? (
          <ErrorState
            title={t('errorTitle')}
            action={
              <Button variant="outline" onClick={() => creators.refetch()}>
                {t('retry')}
              </Button>
            }
          />
        ) : items.length === 0 ? (
          alias || categoryId !== null ? (
            <EmptyState
              icon={<SearchXIcon />}
              title={t('noResultsTitle')}
              action={
                <Button variant="ghost" onClick={clearFilters}>
                  {t('clearFilters')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<UsersIcon />}
              title={t('noCreatorsTitle')}
              description={t('noCreatorsBody')}
            />
          )
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((creator) => (
                <li key={creator.id} className="flex">
                  <CreatorCard
                    creator={creator}
                    categoryTitle={categoryTitle(creator.categoryId)}
                  />
                </li>
              ))}
            </ul>
            {creators.hasNextPage || creators.isFetchNextPageError ? (
              <div className="mt-6 flex justify-center">
                <Button
                  variant="outline"
                  disabled={creators.isFetchingNextPage}
                  onClick={() => creators.fetchNextPage()}
                >
                  {creators.isFetchNextPageError
                    ? t('retry')
                    : creators.isFetchingNextPage
                      ? t('loadingMore')
                      : t('loadMore')}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  )
}

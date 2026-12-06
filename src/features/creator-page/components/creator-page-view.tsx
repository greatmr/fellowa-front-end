import {
  CameraIcon,
  CheckIcon,
  ExternalLinkIcon,
  FileTextIcon,
  FolderOpen,
  GemIcon,
  GlobeIcon,
  HeartIcon,
  InfoIcon,
  PencilLineIcon,
  SparklesIcon,
} from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'

import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { Money } from '@/components/common/money'
import { EditPostIcon } from '@/components/icons/app-icons'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CopyLinkButton } from '@/features/creator-page/components/copy-link-button'
import { CreatorCollections } from '@/features/creator-page/components/creator-collections'
import { CreatorPostList } from '@/features/creator-page/components/creator-post-list'
import { CreatorStickyHeader } from '@/features/creator-page/components/creator-sticky-header'
import {
  CreatorTabs,
  CreatorTabsProvider,
  MiniTabs,
  OpenTabButton,
} from '@/features/creator-page/components/creator-tabs'
import {
  EditProfileButton,
  EditProfileProvider,
} from '@/features/creator-page/components/edit-profile'
import { ExpandableBio } from '@/features/creator-page/components/expandable-bio'
import { FollowButton } from '@/features/creator-page/components/follow-button'
import { GoalCard } from '@/features/creator-page/components/goal-card'
import {
  ByPerspective,
  OwnerPreviewProvider,
  OwnerPreviewToggle,
} from '@/features/creator-page/components/owner-preview'
import {
  OwnGoalAsVisitor,
  OwnGoalCard,
} from '@/features/creator-page/components/own-goal-card'
import { SupportCard } from '@/features/creator-page/components/support-card'
import type {
  CreatorPageData,
  CreatorPageViewer,
} from '@/features/creator-page/server/load-creator-page'
import {
  CREATOR_TABS_ID,
  type CreatorPageTab,
  creatorPageTabs,
} from '@/features/creator-page/lib/tabs'
import type { CreatorTier } from '@/features/creator-page/types/creator-page'
import { PublishButton, PublishPageProvider } from '@/features/dashboard'
import { Link } from '@/i18n/navigation'
import { publicPageTitle } from '@/lib/page-name'
import { cn } from '@/lib/utils'

const HERO_ID = 'creator-page-hero'

/**
 * Public creator page (FE-PAGE-01/02/03; presentation `CreatorProfileView`
 * @ d843c3b, FQ-32 defaults): sticky scroll header, owner preview bar, cover
 * and identity, follower and post chips, tabs Posts · Tiers · About, in one
 * column at the public page width. Posts come from the public list (Q-51):
 * FULL, PARTIAL or TEASER as the server decided, the same for every viewer
 * (FQ-33 A). Collections (FQ-35, BE-CONT-15) are a tab of their own when
 * the creator has any: beyond the design, in the page's own patterns. The
 * owner view is display only; the backend refuses
 * self-interaction. `ownPage` is the owner's own page at `/me`
 * (BE-LAND-10): the lists read the owner's routes, and until the page is
 * published the bar offers publishing instead of the link to share, and posts
 * open in the editor (their public pages are 404 until then). A side column
 * at `lg` (stacked first below it, as designed) holds the goal (FQ-38,
 * FE-PAGE-05) above the one-time support card (FQ-39, FE-PAGE-04): visitors
 * see a visible goal read-only and the support card; the owner on `/me`
 * sees their own goal, hidden or not, editable, and never the support card.
 * On `/me` the owner can switch to the visitor's rendering (FE-PAGE-06,
 * `ByPerspective`: a display switch over what is already on the page), and
 * `inShell` keeps the sticky header inside the studio shell's content column.
 * On `/me` every edit control (owner bar, sticky header, beside the avatar,
 * cover, avatar camera, About) opens the one edit-profile dialog on its own
 * section (FE-PAGE-07). With the owner's show-public-stats switch off,
 * visitors (and the owner's visitor view) see no follower or post counts in
 * the header and the stat row; the owner's own view keeps them with a hint
 * (FQ-42 a: a display choice, the count is still in the payload).
 * Not ported: crypto
 * (FQ-3), member counts (none is public), "most popular" and
 * trial (FQ-12/11), single-post purchase, the avatar shuffle, likes and
 * comments.
 */
export function CreatorPageView({
  profile,
  tiers,
  posts,
  collections,
  categoryTitle,
  goal,
  ownGoal,
  viewer,
  pageUrl,
  pageAddress,
  ownPage,
  categories = [],
  initialTab = 'posts',
  inShell = false,
}: CreatorPageData & {
  initialTab?: CreatorPageTab
  /** Rendered inside the studio shell (`/me`), not the public frame. */
  inShell?: boolean
}) {
  const t = useTranslations('creatorPage')
  const format = useFormatter()
  const title = publicPageTitle(profile)
  const name = title?.name ?? t('unnamed')
  const initial = title?.initial ?? name.slice(0, 1)
  const showAlias = Boolean(title && !title.isAlias && profile.alias)
  const following = profile.viewerFollows ?? false
  // The Collections tab only when there is something to open (FQ-35; an
  // addition beyond the design, which has none).
  const shownCollections =
    collections !== null && collections.length > 0 ? collections : null
  const visibleTabs = creatorPageTabs.filter(
    (tab) => tab !== 'collections' || shownCollections !== null
  )
  const startTab = visibleTabs.includes(initialTab) ? initialTab : 'posts'
  const author = { name, initial, avatarUrl: profile.avatarUrl }
  const listSource = ownPage ? 'ownPage' : 'public'
  const unpublished = ownPage?.isPublished === false
  const postLink = unpublished ? 'editor' : 'reader'
  // FQ-39: visitors only — never on `/me`, never for the page's owner.
  const isOwner = viewer === 'owner'
  const showSupport = !isOwner
  // The owner's editable goal lives on `/me` only.
  const showOwnGoal = isOwner && ownPage !== undefined
  const sideColumn = showSupport || showOwnGoal
  // What a visitor's version of an owner-only spot shows while the owner
  // previews the page (FE-PAGE-06): visitors' controls, display only.
  const ownerOr = (owner: React.ReactNode, visitor: React.ReactNode) =>
    isOwner ? <ByPerspective owner={owner} visitor={visitor} /> : visitor
  // FQ-42 (a): the owner's switch hides the counts from visitors only.
  const statsOr = (stats: React.ReactNode) =>
    profile.showPublicStats ? stats : ownerOr(stats, null)
  const websiteUrl =
    profile.links.find((link) => link.kind === 'website')?.url ?? null
  const aboutText = profile.aboutText || profile.bio

  const tabLabels: Record<CreatorPageTab, string> = {
    posts:
      posts === null
        ? t('tabs.posts')
        : t('tabs.withCount', {
            label: t('tabs.posts'),
            count: format.number(posts.total),
          }),
    tiers:
      tiers === null
        ? t('tabs.tiers')
        : t('tabs.withCount', {
            label: t('tabs.tiers'),
            count: format.number(tiers.length),
          }),
    collections:
      shownCollections === null
        ? t('tabs.collections')
        : t('tabs.withCount', {
            label: t('tabs.collections'),
            count: format.number(shownCollections.length),
          }),
    about: t('tabs.about'),
  }

  const page = (
    <CreatorTabsProvider initialTab={startTab}>
      <CreatorStickyHeader
        watchId={HERO_ID}
        placement={inShell ? 'content' : 'viewport'}
        identity={
          <div className="flex min-w-0 items-center gap-3">
            <CreatorAvatar
              url={profile.avatarUrl}
              initial={initial}
              className="size-10 shrink-0 ring-2 ring-primary/20"
            />
            <div className="grid min-w-0">
              <span className="truncate text-body-sm font-bold text-foreground">
                <bdi>{name}</bdi>
              </span>
              <span className="truncate text-label text-muted-foreground">
                {showAlias ? <bdi dir="ltr">@{profile.alias}</bdi> : null}
                {statsOr(
                  <>
                    {showAlias ? <span aria-hidden> · </span> : null}
                    {t('stickySubtitle', {
                      count: profile.followerCount,
                      formatted: format.number(profile.followerCount),
                    })}
                  </>
                )}
              </span>
            </div>
          </div>
        }
        tabs={
          <MiniTabs
            tabs={visibleTabs}
            labels={tabLabels}
            className="hidden items-center gap-1 rounded-md bg-muted p-1 sm:flex"
          />
        }
        actions={
          <>
            {/* Nothing to share before publication: the link is a 404. */}
            {unpublished ? null : (
              <CopyLinkButton
                url={pageUrl}
                label={t('copyLink')}
                iconOnly
                size="icon-sm"
              />
            )}
            {ownerOr(
              <CreatorActions
                creatorId={profile.id}
                viewer={viewer}
                following={following}
                compact
              />,
              <CreatorActions
                creatorId={profile.id}
                viewer={viewer}
                following={following}
                compact
                preview={isOwner}
              />
            )}
          </>
        }
      />

      <article>
        {!isOwner ? null : unpublished ? (
          <UnpublishedOwnerBar
            creatorId={profile.id}
            hasNoTier={tiers !== null && tiers.length === 0}
          />
        ) : (
          <OwnerBar pageUrl={pageUrl} />
        )}

        <div id={HERO_ID}>
          <div className="relative h-48 w-full overflow-hidden rounded-card sm:h-60">
            <div
              aria-hidden
              className="absolute inset-0 bg-cover-mix bg-cover bg-center"
              style={
                profile.coverUrl
                  ? {
                      backgroundImage: `url(${JSON.stringify(profile.coverUrl)})`,
                    }
                  : undefined
              }
            >
              <div className="absolute inset-0 bg-linear-to-t from-black/60 via-black/20 to-transparent" />
            </div>
            {ownerOr(
              <EditProfileButton
                section="cover"
                size="sm"
                variant="ghost"
                className="absolute end-3.5 top-3.5 z-10 border border-white/20 bg-black/50 text-white backdrop-blur-xs hover:bg-black/70 hover:text-white"
              >
                <CameraIcon aria-hidden />
                {t('editCover')}
              </EditProfileButton>,
              null
            )}
            {websiteUrl ? (
              <Button
                asChild
                size="sm"
                variant="ghost"
                className="absolute end-3.5 bottom-3.5 z-10 border border-white/20 bg-black/50 text-white backdrop-blur-xs hover:bg-black/70 hover:text-white"
              >
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                >
                  <GlobeIcon aria-hidden />
                  {t('officialWebsite')}
                </a>
              </Button>
            ) : null}
          </div>

          <header className="relative -mt-14 px-1 sm:-mt-16 sm:px-3">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="relative mx-auto w-fit shrink-0 sm:mx-0">
                <CreatorAvatar
                  url={profile.avatarUrl}
                  initial={initial}
                  className="size-28 bg-card shadow-md ring-4 ring-background sm:size-32"
                  fallbackClassName="text-headline font-bold"
                />
                {ownerOr(
                  <EditProfileButton
                    section="avatar"
                    size="icon-sm"
                    aria-label={t('editAvatar')}
                    title={t('editAvatar')}
                    className="absolute -end-1 -bottom-1 size-8 border border-white/25 bg-inverse text-inverse-foreground shadow-sm hover:bg-primary hover:text-primary-foreground"
                  >
                    <CameraIcon aria-hidden />
                  </EditProfileButton>,
                  null
                )}
              </div>
              {/* The owner's copy link is in the preview bar above;
                  previewing, the visitor's buttons show, display only. */}
              {ownerOr(
                <div className="flex flex-wrap items-center justify-center gap-2 pb-1 sm:justify-end">
                  <EditProfileButton section="top" size="sm">
                    <PencilLineIcon aria-hidden />
                    {t('editPage')}
                  </EditProfileButton>
                </div>,
                <div className="flex flex-wrap items-center justify-center gap-2 pb-1 sm:justify-end">
                  {unpublished ? null : (
                    <CopyLinkButton
                      url={pageUrl}
                      label={t('share')}
                      variant="ghost"
                      size="sm"
                      className="border"
                    />
                  )}
                  <CreatorActions
                    creatorId={profile.id}
                    viewer={viewer}
                    following={following}
                    preview={isOwner}
                  />
                </div>
              )}
            </div>

            <div className="mt-3.5 text-center sm:text-start">
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                <h1 className="text-headline font-black tracking-tight text-foreground">
                  <bdi>{name}</bdi>
                </h1>
                {categoryTitle ? (
                  <Badge variant="violet">{categoryTitle}</Badge>
                ) : null}
              </div>
              {showAlias ? (
                <p className="mt-1 text-label font-medium text-muted-foreground">
                  <bdi dir="ltr">@{profile.alias}</bdi>
                </p>
              ) : null}
              {profile.bio ? (
                <ExpandableBio
                  bio={profile.bio}
                  className="mx-auto mt-3 max-w-2xl text-body leading-relaxed text-foreground sm:mx-0"
                />
              ) : null}
              {pageAddress || profile.links.length > 0 ? (
                <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-label text-muted-foreground sm:justify-start">
                  {pageAddress ? (
                    <bdi dir="ltr" className="font-medium">
                      {pageAddress}
                    </bdi>
                  ) : null}
                  {pageAddress && profile.links.length > 0 ? (
                    <span aria-hidden>·</span>
                  ) : null}
                  {profile.links.length > 0 ? (
                    <OpenTabButton
                      tab="about"
                      variant="link"
                      className="h-auto p-0 text-label font-medium text-muted-foreground hover:text-foreground"
                    >
                      {t('contactLinks')}
                    </OpenTabButton>
                  ) : null}
                </p>
              ) : null}
            </div>
          </header>
        </div>

        {statsOr(
          <div className="mt-6 flex flex-wrap items-center gap-2.5 border-y py-3.5">
            <StatChip>
              {t.rich('followers', {
                count: profile.followerCount,
                formatted: format.number(profile.followerCount),
                b: (chunks) => <b className="font-semibold">{chunks}</b>,
              })}
            </StatChip>
            {posts === null ? null : (
              <StatChip>
                {t.rich('postsCount', {
                  count: posts.total,
                  formatted: format.number(posts.total),
                  b: (chunks) => <b className="font-semibold">{chunks}</b>,
                })}
              </StatChip>
            )}
            {profile.showPublicStats ? null : (
              <span className="text-label text-muted-foreground">
                {t('statsHiddenHint')}
              </span>
            )}
          </div>
        )}

        <div
          className={cn(
            'mt-6',
            sideColumn && 'grid gap-8 lg:grid-cols-creator-page lg:items-start'
          )}
        >
          <CreatorTabs className="min-w-0 gap-0">
            <div id={CREATOR_TABS_ID} className="scroll-mt-20">
              <TabsList
                aria-label={t('tabsLabel')}
                className="no-scrollbar h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0"
              >
                <UnderlineTab
                  value="posts"
                  icon={<FileTextIcon aria-hidden />}
                  label={t('tabs.posts')}
                  count={posts === null ? null : format.number(posts.total)}
                />
                {shownCollections === null ? null : (
                  <UnderlineTab
                    value="collections"
                    icon={<FolderOpen aria-hidden />}
                    label={t('tabs.collections')}
                    count={format.number(shownCollections.length)}
                  />
                )}
                <UnderlineTab
                  value="tiers"
                  icon={<SparklesIcon aria-hidden />}
                  label={t('tabs.tiers')}
                  count={tiers === null ? null : format.number(tiers.length)}
                />
                <UnderlineTab
                  value="about"
                  icon={<InfoIcon aria-hidden />}
                  label={t('tabs.about')}
                  count={null}
                />
              </TabsList>
            </div>

            {/* Kept mounted (the list is public, so hiding it gates nothing):
              returning to Posts keeps the filter and the pages loaded. */}
            <TabsContent
              value="posts"
              forceMount
              className="mt-8 data-[state=inactive]:hidden"
            >
              {posts === null ? (
                <ErrorState title={t('postsUnavailable')} />
              ) : (
                <CreatorPostList
                  creatorId={profile.id}
                  firstPage={posts}
                  author={author}
                  source={listSource}
                  postLink={postLink}
                />
              )}
            </TabsContent>

            {shownCollections === null ? null : (
              <TabsContent value="collections" className="mt-8">
                <CreatorCollections
                  creatorId={profile.id}
                  collections={shownCollections}
                  author={author}
                  source={listSource}
                  postLink={postLink}
                />
              </TabsContent>
            )}

            <TabsContent value="tiers" className="mt-8 grid gap-6">
              <div>
                <h2 className="text-title-sm font-black text-foreground">
                  {t('tiersHeading')}
                </h2>
                <p className="mt-1 text-label leading-relaxed text-muted-foreground">
                  {t('tiersIntro', { name })}
                </p>
              </div>
              {tiers === null ? (
                <ErrorState title={t('tiersUnavailable')} />
              ) : tiers.length === 0 ? (
                <EmptyState icon={<GemIcon />} title={t('emptyTiers')} />
              ) : (
                <>
                  {ownerOr(
                    null,
                    <p
                      id="creator-join-soon"
                      className="text-label text-muted-foreground"
                    >
                      {t('comingSoon')}
                    </p>
                  )}
                  <ul
                    className={cn(
                      'grid gap-4 sm:grid-cols-2',
                      // Three across only on the full-width (owner) column.
                      !sideColumn && 'lg:grid-cols-3'
                    )}
                  >
                    {tiers.map((tier) => (
                      <li key={tier.id} className="flex">
                        <TierCard
                          tier={tier}
                          join={ownerOr(null, <JoinTierButton />)}
                        />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </TabsContent>

            <TabsContent value="about" className="mt-8">
              {aboutText || profile.links.length > 0 ? (
                <Card className="gap-0 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-title-sm font-black text-foreground">
                      {t('aboutHeading')}
                    </h2>
                    {ownerOr(
                      <EditProfileButton
                        section="about"
                        size="sm"
                        variant="link"
                        className="h-auto p-0"
                      >
                        <PencilLineIcon aria-hidden />
                        {t('editAbout')}
                      </EditProfileButton>,
                      null
                    )}
                  </div>
                  {aboutText ? (
                    <p
                      dir="auto"
                      className="mt-3 text-body leading-8 whitespace-pre-line text-foreground"
                    >
                      {aboutText}
                    </p>
                  ) : null}
                  {profile.links.length > 0 ? (
                    <div className="mt-6 border-t pt-6">
                      <h3 className="mb-3 text-body-sm font-bold text-foreground">
                        {t('linksHeading')}
                      </h3>
                      <ul className="flex flex-wrap gap-2.5">
                        {profile.links.map((link) => (
                          <li key={link.kind}>
                            <Button asChild variant="outline" size="sm">
                              <a
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer nofollow ugc"
                              >
                                {t(`links.${link.kind}`)}
                                <ExternalLinkIcon
                                  aria-hidden
                                  className="size-3.5"
                                />
                              </a>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    // No links yet: the owner is told where to add them.
                    ownerOr(
                      <p className="mt-6 border-t pt-6 text-label text-muted-foreground">
                        {t('ownerNoLinks')}
                      </p>,
                      null
                    )
                  )}
                </Card>
              ) : (
                ownerOr(
                  <EmptyState
                    icon={<InfoIcon />}
                    title={t('ownerEmptyAbout')}
                    description={t('ownerEmptyAboutBody')}
                    action={
                      <EditProfileButton section="about" size="sm">
                        <PencilLineIcon aria-hidden />
                        {t('editAbout')}
                      </EditProfileButton>
                    }
                  />,
                  <EmptyState icon={<InfoIcon />} title={t('emptyAbout')} />
                )
              )}
            </TabsContent>
          </CreatorTabs>
          {sideColumn ? (
            <aside
              aria-label={t('sideColumnLabel')}
              className="order-first grid gap-5 lg:order-none"
            >
              {showOwnGoal ? (
                ownerOr(
                  <OwnGoalCard
                    viewerId={profile.id}
                    initial={ownGoal ?? null}
                  />,
                  <>
                    <OwnGoalAsVisitor
                      viewerId={profile.id}
                      initial={ownGoal ?? null}
                    />
                    <SupportCard name={name} />
                  </>
                )
              ) : (
                <>
                  {goal ? <GoalCard goal={goal} /> : null}
                  {showSupport ? <SupportCard name={name} /> : null}
                </>
              )}
            </aside>
          ) : null}
        </div>
      </article>
    </CreatorTabsProvider>
  )

  if (!isOwner) return page
  return (
    <OwnerPreviewProvider>
      {ownPage ? (
        <EditProfileProvider
          viewerId={profile.id}
          profile={profile}
          categories={categories}
        >
          {page}
        </EditProfileProvider>
      ) : (
        page
      )}
    </OwnerPreviewProvider>
  )
}

function CreatorAvatar({
  url,
  initial,
  className,
  fallbackClassName = 'text-label font-bold',
}: {
  url: string | null
  initial: string
  className?: string
  fallbackClassName?: string
}) {
  return (
    <Avatar className={className}>
      {url ? <AvatarImage src={url} alt="" /> : null}
      <AvatarFallback className={fallbackClassName}>{initial}</AvatarFallback>
    </Avatar>
  )
}

function StatChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-md bg-muted px-3 py-1.5 text-label font-medium text-foreground">
      {children}
    </span>
  )
}

function UnderlineTab({
  value,
  icon,
  label,
  count,
}: {
  value: CreatorPageTab
  icon: React.ReactNode
  label: string
  count: string | null
}) {
  return (
    <TabsTrigger
      value={value}
      className="h-auto flex-none gap-2 rounded-none border-0 border-b-2 border-transparent px-5 pt-2 pb-1.5 text-body-sm font-normal text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-medium data-[state=active]:text-primary data-[state=active]:shadow-none"
    >
      {icon}
      <span>{label}</span>
      {count === null ? null : (
        <span className="rounded-full bg-muted px-2 py-0.5 text-label text-muted-foreground">
          {count}
        </span>
      )}
    </TabsTrigger>
  )
}

/** The bar's notice, which says when the owner is previewing as a visitor. */
function OwnerNotice({ owner }: { owner: string }) {
  const t = useTranslations('creatorPage.preview')
  return <ByPerspective owner={owner} visitor={t('visitorNotice')} />
}

/**
 * The owner's preview bar (presentation :537-573; FE-PAGE-06 @ af4966f
 * :693-773): this is how supporters see the page, with the visitor-view
 * switch, copy link, edit page (the edit-profile dialog, FE-PAGE-07) and
 * «create post» (→ the composer). No avatar shuffle.
 */
function OwnerBar({ pageUrl }: { pageUrl: string | null }) {
  const t = useTranslations('creatorPage')
  const tPanel = useTranslations('panel')

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand-200/70 bg-brand-50 px-5 py-3 dark:border-brand-500/20 dark:bg-brand-500/10">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full bg-brand-500 motion-safe:animate-pulse"
        />
        <p className="text-label font-medium text-brand-900 dark:text-brand-200">
          <OwnerNotice owner={t('ownerNotice')} />
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <OwnerPreviewToggle />
        <CopyLinkButton
          url={pageUrl}
          label={t('copyPageLink')}
          variant="ghost"
          size="sm"
          className="bg-card shadow-xs"
        />
        <EditProfileButton
          section="top"
          size="sm"
          variant="outline"
          className="bg-card"
        >
          {t('editPage')}
        </EditProfileButton>
        <Button asChild size="sm">
          <Link href="/posts/new">
            <EditPostIcon aria-hidden className="size-3.5" />
            {tPanel('newPost')}
          </Link>
        </Button>
      </div>
    </div>
  )
}

/**
 * The owner's bar on the preview of an unpublished page (`/me`, owner
 * decision 2026-11-22): the page as visitors will see it, "not published
 * yet", and the dashboard's one publish action (FE-STUDIO-03's provider, so
 * a single request and pending state; it refreshes the page on success,
 * which then shows the published bar). Held back with its reason while the
 * page has no active tier (CP-05), as on the dashboard (`/tire` and
 * `me/page/tiers` both list active tiers only); a page here always has a
 * username, or the preview would not exist.
 */
function UnpublishedOwnerBar({
  creatorId,
  hasNoTier,
}: {
  creatorId: number
  hasNoTier: boolean
}) {
  const t = useTranslations('creatorPage')
  const tDashboard = useTranslations('panel.dashboard')

  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 rounded-md border border-warning-border bg-warning-subtle px-5 py-3">
      <div className="flex items-center gap-2.5 self-center">
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full bg-warning"
        />
        <p className="text-label font-medium text-foreground">
          <OwnerNotice owner={t('unpublishedNotice')} />
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <OwnerPreviewToggle />
        <EditProfileButton
          section="top"
          size="sm"
          variant="outline"
          className="bg-card"
        >
          {t('editPage')}
        </EditProfileButton>
        <PublishPageProvider viewerId={creatorId}>
          <PublishButton
            withIcon
            blockedReason={hasNoTier ? tDashboard('publishNeedsTier') : null}
          />
        </PublishPageProvider>
      </div>
    </div>
  )
}

function signInHref(creatorId: number) {
  return {
    pathname: '/auth',
    query: { returnTo: `/creators/${creatorId}` },
  } as const
}

/**
 * Follow and Support / Join. Owner → edit page (the dialog). Anonymous → Follow signs in
 * and comes back. Signed in → a working Follow (FE-PAGE-02). Support / Join
 * opens the Tiers tab for every visitor, where joining waits for checkout
 * (FE-PAY-01). `compact` is the sticky header's version: Follow only from
 * `sm` up. `preview`: the owner previewing as a visitor (FE-PAGE-06) sees
 * Follow disabled, since the backend refuses following oneself.
 */
function CreatorActions({
  creatorId,
  viewer,
  following,
  compact = false,
  preview = false,
}: {
  creatorId: number
  viewer: CreatorPageViewer
  following: boolean
  compact?: boolean
  preview?: boolean
}) {
  const t = useTranslations('creatorPage')

  if (viewer === 'owner' && !preview) {
    return (
      <EditProfileButton section="top" size="sm">
        {t('editPage')}
      </EditProfileButton>
    )
  }
  return (
    <>
      <div className={compact ? 'hidden sm:block' : undefined}>
        {preview ? (
          <Button variant="outline" size="sm" disabled>
            {t('follow')}
          </Button>
        ) : viewer === 'anonymous' ? (
          <Button asChild variant="outline" size="sm">
            <Link href={signInHref(creatorId)}>{t('follow')}</Link>
          </Button>
        ) : (
          <FollowButton creatorId={creatorId} following={following} />
        )}
      </div>
      <OpenTabButton tab="tiers" size="sm">
        <HeartIcon aria-hidden className="fill-current" />
        {t('support')}
      </OpenTabButton>
    </>
  )
}

/**
 * Join stays disabled for every visitor until checkout exists (FE-PAY-01,
 * FQ-32 item 6).
 */
function JoinTierButton() {
  const t = useTranslations('creatorPage')
  return (
    <Button
      variant="outline"
      className="mt-4 w-full"
      disabled
      aria-describedby="creator-join-soon"
    >
      {t('joinTier')}
    </Button>
  )
}

/**
 * One tier (presentation :1050-1106) without badge, trial or supporters.
 * `join` is the visitor's join button; nothing for the owner.
 */
function TierCard({
  tier,
  join,
}: {
  tier: CreatorTier
  join: React.ReactNode
}) {
  const t = useTranslations('creatorPage')

  return (
    <Card className="flex-1 gap-0 overflow-hidden p-0">
      {tier.coverUrl ? (
        // No allowed host in `images.remotePatterns` yet: unoptimized, as
        // the creator's own pages render the same URLs.
        <Image
          src={tier.coverUrl}
          alt={t('tierCoverAlt', { title: tier.title })}
          width={640}
          height={256}
          unoptimized
          className="h-32 w-full object-cover"
        />
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <h3 dir="auto" className="text-subtitle font-bold text-foreground">
          {tier.title}
        </h3>
        <p className="mt-2 flex items-baseline gap-1">
          <span className="numeric text-title font-black text-foreground">
            <Money
              amountToman={tier.priceToman}
              unitClassName="text-body font-medium text-muted-foreground"
            />
          </span>
          <span className="text-label font-medium text-muted-foreground">
            {t('perMonth')}
          </span>
        </p>
        {tier.description ? (
          <p
            dir="auto"
            className="mt-2 text-body-sm leading-6 text-muted-foreground"
          >
            {tier.description}
          </p>
        ) : null}
        <div aria-hidden className="my-4 h-px bg-border" />
        {tier.benefits.length > 0 ? (
          <ul className="grid flex-1 content-start gap-2 text-label leading-relaxed text-foreground">
            {tier.benefits.map((benefit) => (
              <li key={benefit.id} className="flex items-start gap-2">
                <CheckIcon
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <span dir="auto">{benefit.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex-1" />
        )}
        {join}
      </div>
    </Card>
  )
}

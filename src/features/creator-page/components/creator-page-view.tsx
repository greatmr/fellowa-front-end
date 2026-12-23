import {
  CameraIcon,
  CheckIcon,
  FolderOpen,
  GlobeIcon,
  InfoIcon,
  PenLineIcon,
  PlusIcon,
  RocketIcon,
  SendIcon,
  VideoIcon,
} from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'

import { LogoHeart } from '@/components/brand/fellowa-logo'
import { WavePattern } from '@/components/brand/wave-pattern'
import { ErrorState } from '@/components/common/error-state'
import { Money } from '@/components/common/money'
import {
  EditPostIcon,
  PlansIcon,
  PostsIcon,
} from '@/components/icons/app-icons'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CopyLinkButton } from '@/features/creator-page/components/copy-link-button'
import { CreatorCollections } from '@/features/creator-page/components/creator-collections'
import { CreatorPostList } from '@/features/creator-page/components/creator-post-list'
import { CreatorStickyHeader } from '@/features/creator-page/components/creator-sticky-header'
import {
  CreatorTabColumns,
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
import {
  FacebookIcon,
  InstagramIcon,
  TwitterIcon,
  YoutubeIcon,
} from '@/features/creator-page/components/social-icons'
import { SupportCard } from '@/features/creator-page/components/support-card'
import {
  TierManagementBar,
  TierShowcase,
} from '@/features/creator-page/components/tier-showcase'
import type {
  CreatorPageData,
  CreatorPageViewer,
} from '@/features/creator-page/server/load-creator-page'
import {
  CREATOR_TABS_ID,
  type CreatorPageTab,
  creatorPageTabs,
} from '@/features/creator-page/lib/tabs'
import type {
  CreatorLink,
  CreatorTier,
} from '@/features/creator-page/types/creator-page'
import {
  PublishButton,
  PublishPageProvider,
  publicPageAddress,
} from '@/features/dashboard'
import { Link } from '@/i18n/navigation'
import { env } from '@/lib/env'
import { publicPageTitle } from '@/lib/page-name'
import { cn } from '@/lib/utils'

const HERO_ID = 'creator-page-hero'

/** The About tab's channel order (presentation :1835-1889 @ af4966f). */
const LINK_ORDER: readonly CreatorLink['kind'][] = [
  'instagram',
  'youtube',
  'telegram',
  'twitter',
  'website',
  'facebook',
  'video',
]

const LINK_ICONS: Record<
  CreatorLink['kind'],
  (props: { className?: string }) => React.ReactNode
> = {
  instagram: InstagramIcon,
  youtube: YoutubeIcon,
  telegram: (props) => <SendIcon aria-hidden {...props} />,
  twitter: TwitterIcon,
  website: (props) => <GlobeIcon aria-hidden {...props} />,
  facebook: FacebookIcon,
  video: (props) => <VideoIcon aria-hidden {...props} />,
}

/** The small buttons' 14px icons (the prototype's `h-3.5 w-3.5`). */
const SMALL_ICONS = '[&_svg]:size-3.5'

/** The cover's translucent buttons (presentation :798, :810 @ af4966f). */
const ON_COVER =
  'absolute end-3.5 z-10 h-auto gap-1.5 rounded-md border border-white/20 bg-black/50 px-3 py-1.5 text-label font-semibold text-white backdrop-blur-xs hover:bg-black/70 hover:text-white has-[>svg]:px-3'

/**
 * Public creator page, matched to presentation `CreatorProfileView` @
 * af4966f element by element (FE-PAGE-08, design-parity gate): the sticky
 * scroll header, the owner's status bar, the cover and identity, name with
 * the category beside it, bio, address and links line, the stacked stats,
 * the underline tabs Posts · Tiers · About, then the Tiers tab full width
 * and the other tabs beside the side column (goal and support).
 *
 * Posts come from the public list (Q-51): FULL, PARTIAL or TEASER as the
 * server decided, the same for every viewer (FQ-33 A). Collections (FQ-35,
 * BE-CONT-15) are a tab of their own when the creator has any. `ownPage` is
 * the owner's own page at `/me` (BE-LAND-10): the lists read the owner's
 * routes, and until publication the bar offers publishing and posts open in
 * the editor. On `/me` the owner can switch to the visitor's rendering
 * (FE-PAGE-06, `ByPerspective`), every edit control opens the one
 * edit-profile dialog on its own section (FE-PAGE-07), and `inShell` keeps
 * the sticky header inside the studio shell's content column.
 *
 * Where it differs from the prototype, by decision or contract: the support
 * card is for visitors only (FQ-39); no member count, likes, comments,
 * bookmarks, single-post purchase, yearly billing, «محبوب‌ترین» or tier
 * hint (no contract, FQ-40); joining enters the plan checkout (FE-PAY-01);
 * the stats switch hides the counts from everyone, as designed (FQ-42 a).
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
  // A post's link to share: its reader page, once the page is public.
  const postShareBase = unpublished
    ? null
    : publicPageAddress(env.NEXT_PUBLIC_APP_URL, profile.id).url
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
  // FQ-42 (a), as designed (:973): the switch hides the counts on the page.
  const showStats = profile.showPublicStats
  const websiteUrl =
    profile.links.find((link) => link.kind === 'website')?.url ?? null
  const aboutText = profile.aboutText || profile.bio
  const links = [...profile.links].sort(
    (a, b) => LINK_ORDER.indexOf(a.kind) - LINK_ORDER.indexOf(b.kind)
  )

  const withCount = (label: string, count: number | null) =>
    count === null
      ? label
      : t('tabs.withCount', { label, count: format.number(count) })
  // The sticky header's compact labels (:628-633).
  const miniLabels: Record<CreatorPageTab, string> = {
    posts: withCount(t('tabs.posts'), posts === null ? null : posts.total),
    tiers: withCount(
      t('tabs.tiersShort'),
      tiers === null ? null : tiers.length
    ),
    collections: withCount(
      t('tabs.collections'),
      shownCollections === null ? null : shownCollections.length
    ),
    about: t('tabs.about'),
  }

  const side = !sideColumn ? null : (
    <aside
      aria-label={t('sideColumnLabel')}
      className="order-first grid content-start gap-5 lg:order-none"
    >
      {showOwnGoal ? (
        ownerOr(
          <OwnGoalCard viewerId={profile.id} initial={ownGoal ?? null} />,
          <OwnGoalAsVisitor
            viewerId={profile.id}
            initial={ownGoal ?? null}
            supportName={name}
            inShell={inShell}
          />
        )
      ) : (
        <>
          {goal ? <GoalCard goal={goal} /> : null}
          {showSupport ? <SupportCard name={name} inShell={inShell} /> : null}
        </>
      )}
    </aside>
  )

  const page = (
    <CreatorTabsProvider initialTab={startTab}>
      <CreatorStickyHeader
        watchId={HERO_ID}
        placement={inShell ? 'content' : 'viewport'}
        identity={
          <div className="flex min-w-0 items-center gap-2.5">
            <CreatorAvatar
              url={profile.avatarUrl}
              initial={initial}
              className="size-9 shrink-0 rounded-md border"
              fallbackClassName="text-label font-bold"
            />
            <div className="min-w-0">
              <span className="block truncate text-body-sm font-bold text-foreground">
                <bdi>{name}</bdi>
              </span>
              {showAlias ? (
                <p className="numeric truncate text-caption text-muted-foreground">
                  <bdi dir="ltr">@{profile.alias}</bdi>
                </p>
              ) : null}
            </div>
          </div>
        }
        tabs={
          <MiniTabs
            tabs={visibleTabs}
            labels={miniLabels}
            className="hidden items-center gap-1 rounded-md bg-ink-900/4 p-1 md:flex dark:bg-white/5"
          />
        }
        actions={
          <>
            {/* The public link is a 404 until publication (BE-LAND-10). */}
            {unpublished ? null : (
              <CopyLinkButton
                url={pageUrl}
                label={t('copyPageLink')}
                iconOnly
                size="icon-sm"
                className="size-8 border-input text-muted-foreground shadow-none [&_svg]:size-3.5"
              />
            )}
            {ownerOr(
              <EditProfileButton section="top" size="sm">
                {t('editPage')}
              </EditProfileButton>,
              <OpenTabButton tab="tiers" size="sm" className={SMALL_ICONS}>
                <LogoHeart filled />
                {t('joinOrSupport')}
              </OpenTabButton>
            )}
          </>
        }
      />

      <article>
        {isOwner ? (
          <OwnerBar
            creatorId={profile.id}
            unpublished={unpublished}
            hasNoTier={tiers !== null && tiers.length === 0}
          />
        ) : null}

        <div id={HERO_ID}>
          <div className="relative h-48 overflow-hidden rounded-md sm:h-60">
            <div
              aria-hidden
              className={cn(
                'absolute inset-0 bg-cover bg-center',
                profile.coverUrl
                  ? 'bg-ink-100 dark:bg-ink-800'
                  : 'bg-cover-brand'
              )}
              style={
                profile.coverUrl
                  ? {
                      backgroundImage: `url(${JSON.stringify(profile.coverUrl)})`,
                    }
                  : undefined
              }
            >
              {profile.coverUrl ? null : (
                <WavePattern
                  variant="rings-16"
                  className="absolute -start-24 -bottom-32 size-140 text-ink-50 opacity-16"
                />
              )}
              <div className="absolute inset-0 bg-linear-to-t from-black/55 via-black/15 to-transparent" />
            </div>
            {ownerOr(
              <EditProfileButton
                section="cover"
                size="sm"
                variant="ghost"
                className={cn(ON_COVER, SMALL_ICONS, 'top-3.5')}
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
                className={cn(ON_COVER, SMALL_ICONS, 'bottom-3.5')}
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

          <header className="relative -mt-12 sm:-mt-14">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="relative shrink-0 self-start sm:ms-5">
                <CreatorAvatar
                  url={profile.avatarUrl}
                  initial={initial}
                  className="size-24 rounded-tile border bg-card shadow-sm ring-4 ring-background sm:size-28"
                  fallbackClassName="text-2xl font-black"
                />
                {ownerOr(
                  <EditProfileButton
                    section="avatar"
                    size="icon-sm"
                    aria-label={t('editAvatar')}
                    title={t('editAvatar')}
                    className="absolute -end-1 -bottom-1 size-8 rounded-md border border-white/25 bg-ink-900/90 text-white shadow-sm hover:bg-ink-800 hover:text-white [&_svg]:size-3.5"
                  >
                    <CameraIcon aria-hidden />
                  </EditProfileButton>,
                  null
                )}
              </div>
              {/* Flush to the end (left in RTL), as designed (:858). */}
              <div className="flex w-full flex-wrap items-center justify-end gap-2 pb-1 sm:w-auto">
                {unpublished ? null : (
                  <CopyLinkButton
                    url={pageUrl}
                    label={t('copyLink')}
                    size="sm"
                    className={SMALL_ICONS}
                  />
                )}
                {ownerOr(
                  <EditProfileButton
                    section="top"
                    size="sm"
                    className={SMALL_ICONS}
                  >
                    <PenLineIcon aria-hidden />
                    {t('editPage')}
                  </EditProfileButton>,
                  <CreatorActions
                    creatorId={profile.id}
                    viewer={viewer}
                    following={following}
                    preview={isOwner}
                  />
                )}
              </div>
            </div>

            <div className="mt-5 sm:px-1">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10">
                <div className="min-w-0 flex-1 text-start">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {/* 24/28px: the prototype's name size, between the
                        type scale's title (22) and headline (26). */}
                    <h1 className="text-[1.5rem] leading-tight font-black tracking-tight text-foreground sm:text-[1.75rem]">
                      <bdi>{name}</bdi>
                    </h1>
                    {categoryTitle ? (
                      <span className="text-label font-medium text-muted-foreground">
                        {categoryTitle}
                      </span>
                    ) : null}
                  </div>
                  {profile.bio ? (
                    <ExpandableBio
                      bio={profile.bio}
                      className="mt-2.5 max-w-2xl text-body leading-7 text-muted-foreground"
                    />
                  ) : null}
                  {pageAddress || links.length > 0 ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-ink-400 dark:text-ink-500">
                      {pageAddress ? (
                        <bdi
                          dir="ltr"
                          className="font-medium text-muted-foreground"
                        >
                          {pageAddress}
                        </bdi>
                      ) : null}
                      {pageAddress && links.length > 0 ? (
                        <span aria-hidden>·</span>
                      ) : null}
                      {links.length > 0 ? (
                        <OpenTabButton
                          tab="about"
                          variant="link"
                          className="h-auto p-0 text-label font-medium text-muted-foreground hover:text-foreground hover:no-underline"
                        >
                          {t('contactLinks')}
                        </OpenTabButton>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* Followers follow the switch, posts are always shown
                    (`3bb7720`); the member count has no contract (FQ-40). */}
                {showStats || posts !== null ? (
                  <dl className="flex shrink-0 items-center gap-7 border-t pt-4 sm:gap-9 md:border-t-0 md:pt-0">
                    {showStats ? (
                      <Stat
                        label={t('stats.followers')}
                        value={format.number(profile.followerCount)}
                      />
                    ) : null}
                    {posts === null ? null : (
                      <Stat
                        label={t('stats.posts')}
                        value={format.number(posts.total)}
                      />
                    )}
                  </dl>
                ) : null}
              </div>
            </div>
          </header>
        </div>

        <CreatorTabs className="gap-0">
          <div id={CREATOR_TABS_ID} className="mt-6 scroll-mt-20">
            <TabsList
              aria-label={t('tabsLabel')}
              className="no-scrollbar h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0"
            >
              <UnderlineTab
                value="posts"
                icon={<PostsIcon className="size-4" />}
                label={t('tabs.posts')}
                count={posts === null ? null : format.number(posts.total)}
              />
              {shownCollections === null ? null : (
                <UnderlineTab
                  value="collections"
                  icon={<FolderOpen aria-hidden className="size-4" />}
                  label={t('tabs.collections')}
                  count={format.number(shownCollections.length)}
                />
              )}
              <UnderlineTab
                value="tiers"
                icon={<PlansIcon className="size-4" />}
                label={t('tabs.tiers')}
                count={tiers === null ? null : format.number(tiers.length)}
              />
              <UnderlineTab
                value="about"
                icon={<InfoIcon aria-hidden className="size-4" />}
                label={t('tabs.about')}
                count={null}
              />
            </TabsList>
          </div>

          <CreatorTabColumns
            side={side}
            main={
              <>
                {/* Kept mounted (the list is public, so hiding it gates
                    nothing): returning to Posts keeps the filter and the
                    pages loaded. */}
                <TabsContent
                  value="posts"
                  forceMount
                  className="data-[state=inactive]:hidden"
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
                      shareBase={postShareBase}
                      action={ownerOr(<CreatePostButton />, null)}
                      empty={ownerOr(
                        <ShowcaseEmpty
                          icon={<PostsIcon className="size-6" />}
                          title={t('posts.emptyOwnerTitle')}
                          body={t('posts.emptyOwnerBody')}
                          action={
                            <Button asChild size="sm" className="mt-5">
                              <Link href="/posts/new">
                                <EditPostIcon className="size-4" />
                                {t('posts.createFirst')}
                              </Link>
                            </Button>
                          }
                        />,
                        <ShowcaseEmpty
                          icon={<PostsIcon className="size-6" />}
                          title={t('posts.emptyTitle')}
                          body={t('posts.emptyBody')}
                          action={
                            <FollowFirstPostButton
                              creatorId={profile.id}
                              viewer={viewer}
                              following={following}
                              preview={isOwner}
                            />
                          }
                        />
                      )}
                    />
                  )}
                </TabsContent>

                {shownCollections === null ? null : (
                  <TabsContent value="collections">
                    <CreatorCollections
                      creatorId={profile.id}
                      collections={shownCollections}
                      author={author}
                      source={listSource}
                      postLink={postLink}
                    />
                  </TabsContent>
                )}

                <TabsContent value="tiers" className="grid gap-8">
                  <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
                    {/* 22/25px: the prototype's showcase heading. */}
                    <h2 className="text-title font-black tracking-tight text-foreground sm:text-[1.5625rem]">
                      {t('tiersHeading')}
                    </h2>
                    <p className="mt-2 max-w-lg text-body-sm leading-relaxed text-muted-foreground">
                      {t('tiersIntro', { name })}
                    </p>
                  </div>
                  {tiers === null ? (
                    <ErrorState title={t('tiersUnavailable')} />
                  ) : tiers.length === 0 ? (
                    ownerOr(
                      <ShowcaseEmpty
                        tile
                        icon={<PlansIcon className="size-6" />}
                        title={t('emptyTiers.ownerTitle')}
                        body={t('emptyTiers.ownerBody')}
                        action={
                          <Button
                            asChild
                            size="sm"
                            className={cn('mt-5', SMALL_ICONS)}
                          >
                            <Link href="/tiers">
                              <PlusIcon aria-hidden />
                              {t('emptyTiers.create')}
                            </Link>
                          </Button>
                        }
                      />,
                      <ShowcaseEmpty
                        tile
                        icon={<PlansIcon className="size-6" />}
                        title={t('emptyTiers.title')}
                        body={t('emptyTiers.visitorBody')}
                        action={
                          <OpenTabButton
                            tab="posts"
                            variant="outline"
                            size="sm"
                            className="mt-5"
                          >
                            {t('emptyTiers.toPosts')}
                          </OpenTabButton>
                        }
                      />
                    )
                  ) : (
                    <div className="grid gap-5">
                      <TierShowcase
                        footer={ownerOr(
                          <TierManagementBar>
                            <p className="text-[0.78125rem] text-ink-600 dark:text-ink-300">
                              {t('tiersBarHint')}
                            </p>
                            <Button
                              asChild
                              variant="dark"
                              size="sm"
                              className={cn('shrink-0', SMALL_ICONS)}
                            >
                              <Link href="/tiers">
                                <PenLineIcon aria-hidden />
                                {t('manageTiers')}
                              </Link>
                            </Button>
                          </TierManagementBar>,
                          null
                        )}
                        cards={tiers.map((tier) => (
                          <TierCard
                            key={tier.id}
                            tier={tier}
                            action={ownerOr(
                              <Button
                                asChild
                                variant="outline"
                                className={cn('w-full', SMALL_ICONS)}
                              >
                                <Link href="/tiers">
                                  <PenLineIcon aria-hidden />
                                  {t('editTier')}
                                </Link>
                              </Button>,
                              <JoinTierButton
                                creatorId={profile.id}
                                tierId={tier.id}
                                highlighted={tier.highlighted}
                                viewer={viewer}
                                preview={isOwner}
                              />
                            )}
                          />
                        ))}
                      />
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="about">
                  <Card className="gap-0 p-6 shadow-none">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-subtitle font-bold text-foreground">
                        {t('aboutHeading', { name })}
                      </h2>
                      {ownerOr(
                        <EditProfileButton
                          section="about"
                          size="sm"
                          variant="link"
                          className="h-auto gap-1.5 p-0 text-label font-semibold has-[>svg]:px-0 [&_svg]:size-3.5"
                        >
                          <PenLineIcon aria-hidden />
                          {t('editAbout')}
                        </EditProfileButton>,
                        null
                      )}
                    </div>
                    {aboutText ? (
                      <p
                        dir="auto"
                        className="mt-3 text-body leading-8 whitespace-pre-line text-ink-700 dark:text-ink-200"
                      >
                        {aboutText}
                      </p>
                    ) : null}
                    <div className="mt-6 border-t pt-5">
                      <h3 className="text-body-sm font-bold text-foreground">
                        {t('linksHeading')}
                      </h3>
                      {links.length > 0 ? (
                        <ul className="mt-3 flex flex-wrap gap-2.5">
                          {links.map((link) => {
                            const Icon = LINK_ICONS[link.kind]
                            return (
                              <li key={link.kind}>
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow ugc"
                                  className="inline-flex items-center gap-2 rounded-md border border-input px-3.5 py-2 text-label font-semibold text-ink-800 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring dark:text-ink-200"
                                >
                                  <Icon className="size-4 text-muted-foreground" />
                                  <span>{t(`links.${link.kind}`)}</span>
                                </a>
                              </li>
                            )
                          })}
                        </ul>
                      ) : (
                        ownerOr(
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-ink-900/12 bg-ink-50/50 px-4 py-3 dark:border-white/12 dark:bg-white/2">
                            <p className="text-label text-muted-foreground">
                              {t('ownerNoLinks')}
                            </p>
                            <EditProfileButton
                              section="links"
                              size="sm"
                              variant="outline"
                            >
                              {t('addLinks')}
                            </EditProfileButton>
                          </div>,
                          <p className="mt-2 text-label text-muted-foreground">
                            {t('noLinks')}
                          </p>
                        )
                      )}
                    </div>
                  </Card>
                </TabsContent>
              </>
            }
          />
        </CreatorTabs>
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

/**
 * The creator's image in a box of the caller's shape; without an image, the
 * initial on the brand gradient (presentation :606-613, :833-840).
 */
function CreatorAvatar({
  url,
  initial,
  className,
  fallbackClassName,
}: {
  url: string | null
  initial: string
  className?: string
  fallbackClassName?: string
}) {
  return (
    <Avatar className={className}>
      {url ? <AvatarImage src={url} alt="" className="object-cover" /> : null}
      <AvatarFallback
        className={cn(
          'rounded-none bg-cover-brand text-white',
          fallbackClassName
        )}
      >
        {initial}
      </AvatarFallback>
    </Avatar>
  )
}

/** One stacked metric (presentation :975-992): label over the figure. */
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-start">
      <dt className="text-label font-medium text-muted-foreground">{label}</dt>
      <dd className="numeric-price mt-0.5 text-title-sm font-extrabold text-foreground">
        {value}
      </dd>
    </div>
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
      className="h-auto flex-none shrink-0 gap-2 rounded-none border-0 border-b-2 border-transparent px-4 pt-2 pb-2.5 text-body-sm font-medium text-muted-foreground hover:text-foreground data-[state=active]:border-link data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-link data-[state=active]:shadow-none dark:data-[state=active]:border-link dark:data-[state=active]:bg-transparent"
    >
      {icon}
      <span>{label}</span>
      {count === null ? null : (
        <span className="numeric rounded-sm bg-ink-900/6 px-1.5 py-0.5 text-caption font-semibold text-muted-foreground dark:bg-white/10">
          {count}
        </span>
      )}
    </TabsTrigger>
  )
}

/**
 * An empty showcase (presentation posts :1480-1505, tiers :1114-1146): an
 * icon tile, a title, a line and the owner's or visitor's next step. `tile`
 * is the Tiers tab's narrower, rounder card.
 */
function ShowcaseEmpty({
  icon,
  title,
  body,
  action,
  tile = false,
}: {
  icon: React.ReactNode
  title: string
  body: string
  action?: React.ReactNode
  tile?: boolean
}) {
  return (
    <Card
      className={cn(
        'items-center gap-0 px-6 py-14 text-center shadow-none',
        tile && 'mx-auto w-full max-w-lg rounded-tile'
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-md bg-ink-900/5 text-muted-foreground dark:bg-white/6">
        {icon}
      </span>
      <h3
        className={cn(
          'text-body-lg font-bold text-foreground',
          tile ? 'mt-3.5' : 'mt-4'
        )}
      >
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-body-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
      {action}
    </Card>
  )
}

/** The owner's «create post» in the Posts tab (owner, 2026-12-06 item 5). */
function CreatePostButton() {
  const t = useTranslations('creatorPage.posts')
  return (
    <Button asChild size="sm" className={SMALL_ICONS}>
      <Link href="/posts/new">
        <EditPostIcon />
        {t('create')}
      </Link>
    </Button>
  )
}

/**
 * The owner's status bar (presentation :693-773 @ af4966f): what the page
 * is (live preview, the visitor view, or a draft with its next step), the
 * visitor-view switch, «edit page» (the edit-profile dialog, FE-PAGE-07) and
 * «create post», or «publish» while the page is a draft (the dashboard's one
 * publish action, FE-STUDIO-03's provider). Publishing is held back while
 * the page has no active tier (CP-05).
 */
function OwnerBar({
  creatorId,
  unpublished,
  hasNoTier,
}: {
  creatorId: number
  unpublished: boolean
  hasNoTier: boolean
}) {
  const t = useTranslations('creatorPage')
  const tPanel = useTranslations('panel')

  return (
    <div
      className={cn(
        'mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3',
        unpublished
          ? 'border-amber-500/30 bg-amber-50/70 dark:border-amber-400/25 dark:bg-amber-500/10'
          : 'bg-card dark:bg-ink-800/60'
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-label font-semibold text-foreground">
          {unpublished ? (
            t('owner.draftNotice')
          ) : (
            <ByPerspective
              owner={t('owner.liveNotice')}
              visitor={t('owner.visitorNotice')}
            />
          )}
        </p>
        {unpublished ? (
          <p className="mt-0.5 text-caption text-ink-600 dark:text-ink-300">
            {t('owner.draftHint')}
          </p>
        ) : null}
      </div>
      {/* May shrink, so that its own wrap applies: the prototype's
          `shrink-0` (:718) keeps the three buttons on one line, wider than
          a 390px screen («back to owner view» + «publish»: 382px against
          324), which pushed the page sideways. */}
      <div className="flex flex-wrap items-center gap-2">
        <OwnerPreviewToggle />
        {unpublished ? (
          <PublishPageProvider viewerId={creatorId}>
            <PublishButton
              blocked={hasNoTier}
              icon={<RocketIcon aria-hidden />}
              className={SMALL_ICONS}
            />
          </PublishPageProvider>
        ) : (
          <Button asChild size="sm" variant="dark" className={SMALL_ICONS}>
            <Link href="/posts/new">
              <EditPostIcon />
              {tPanel('newPost')}
            </Link>
          </Button>
        )}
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
 * The visitor's Follow and «join» (presentation :881-921): Follow is dark,
 * and once following an outline with a check; «join» opens the Tiers tab,
 * where each plan's join button starts its checkout (FE-PAY-01). Anonymous → Follow signs in
 * and comes back. `preview`: the owner previewing as a visitor (FE-PAGE-06)
 * sees Follow disabled, since the backend refuses following oneself.
 */
function CreatorActions({
  creatorId,
  viewer,
  following,
  preview = false,
}: {
  creatorId: number
  viewer: CreatorPageViewer
  following: boolean
  preview?: boolean
}) {
  const t = useTranslations('creatorPage')

  return (
    <>
      {preview ? (
        <Button variant="dark" size="sm" className="min-w-28" disabled>
          {t('follow')}
        </Button>
      ) : viewer === 'anonymous' ? (
        <Button asChild variant="dark" size="sm" className="min-w-28">
          <Link href={signInHref(creatorId)}>{t('follow')}</Link>
        </Button>
      ) : (
        <FollowButton creatorId={creatorId} following={following} />
      )}
      <OpenTabButton tab="tiers" size="sm" className={SMALL_ICONS}>
        <LogoHeart filled />
        {t('join')}
      </OpenTabButton>
    </>
  )
}

/**
 * The visitor's follow button in the posts tab's empty state (presentation
 * `CreatorProfileView` :1494-1512 @ cfc9734): dark «follow to hear about the
 * first post», an outline with a check once following. As the header's
 * Follow: anonymous signs in and comes back, and the owner previewing the
 * page sees it disabled (the backend refuses following oneself).
 */
function FollowFirstPostButton({
  creatorId,
  viewer,
  following,
  preview,
}: {
  creatorId: number
  viewer: CreatorPageViewer
  following: boolean
  preview: boolean
}) {
  const t = useTranslations('creatorPage.posts')

  return preview ? (
    <Button variant="dark" size="sm" className="mt-5" disabled>
      {t('followFirst')}
    </Button>
  ) : viewer === 'anonymous' ? (
    <Button asChild variant="dark" size="sm" className="mt-5">
      <Link href={signInHref(creatorId)}>{t('followFirst')}</Link>
    </Button>
  ) : (
    <FollowButton
      creatorId={creatorId}
      following={following}
      followLabel={t('followFirst')}
      followingLabel={t('followingFirst')}
      className="mt-5"
    />
  )
}

/**
 * The design's universal «عضویت», dark, on a tier card (FE-PAY-01). A signed-in
 * visitor enters the plan's checkout; an anonymous one signs in and comes
 * back to this page. The owner previewing the page sees it disabled: one
 * shared self-interaction guard (the backend refuses a purchase on one's own
 * page, `PAYOUTS_OWN_TIER`, and the checkout shows the self notice).
 */
function JoinTierButton({
  creatorId,
  tierId,
  highlighted,
  viewer,
  preview,
}: {
  creatorId: number
  tierId: number
  highlighted: boolean
  viewer: CreatorPageViewer
  preview: boolean
}) {
  const t = useTranslations('creatorPage')
  if (preview) {
    return (
      <Button
        variant={highlighted ? 'default' : 'dark'}
        className="w-full py-2.5"
        disabled
      >
        {t('join')}
      </Button>
    )
  }
  return (
    <Button
      asChild
      variant={highlighted ? 'default' : 'dark'}
      className="w-full py-2.5"
    >
      <Link
        href={
          viewer === 'anonymous'
            ? signInHref(creatorId)
            : {
                pathname: '/checkout',
                query: { creator: String(creatorId), tier: String(tierId) },
              }
        }
      >
        {t('join')}
      </Link>
    </Button>
  )
}

/**
 * One tier (presentation :1200-1353 @ af4966f): cover, name, monthly price,
 * description, the call to action above the perks, a rule, then the perks.
 * «محبوب‌ترین» on the cover (BE-TIER-10). Not ported: the yearly price (BE-TIER-11).
 */
function TierCard({
  tier,
  action,
}: {
  tier: CreatorTier
  action: React.ReactNode
}) {
  const t = useTranslations('creatorPage')

  return (
    <Card className="flex-1 gap-0 overflow-hidden rounded-tile border-input p-0 transition-all duration-200 hover:border-foreground/20 hover:shadow-md">
      {tier.coverUrl ? (
        <div className="relative h-36 w-full overflow-hidden bg-ink-900">
          {/* No allowed host in `images.remotePatterns` yet: unoptimized,
              as the creator's own pages render the same URLs. */}
          <Image
            src={tier.coverUrl}
            alt={t('tierCoverAlt', { title: tier.title })}
            width={640}
            height={288}
            unoptimized
            className="size-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent" />
          {tier.highlighted ? (
            <span className="absolute end-3 top-3 rounded-sm bg-brand-600 px-2.5 py-0.5 text-caption font-bold text-white shadow-xs">
              {t('tierHighlighted')}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-6">
        <h3 dir="auto" className="text-title-sm font-extrabold text-foreground">
          {tier.title}
        </h3>
        <div className="mt-3.5 min-h-17">
          <p className="flex flex-wrap items-baseline gap-1.5">
            <span className="numeric-price text-headline leading-none font-black text-foreground">
              <Money amountToman={tier.priceToman} />
            </span>
            <span className="text-label font-medium text-muted-foreground">
              {t('perMonth')}
            </span>
          </p>
        </div>
        {tier.description ? (
          <p
            dir="auto"
            className="mt-3 text-body-sm leading-relaxed text-muted-foreground"
          >
            {tier.description}
          </p>
        ) : null}
        <div className="mt-5">{action}</div>
        <div aria-hidden className="my-5 h-px bg-border" />
        <ul className="grid flex-1 content-start gap-2.5 text-body-sm leading-relaxed text-ink-700 dark:text-ink-200">
          {tier.benefits.map((benefit) => (
            <li key={benefit.id} className="flex items-start gap-2.5">
              <CheckIcon
                aria-hidden
                strokeWidth={2.5}
                className="mt-1 size-4 shrink-0 text-link"
              />
              <span dir="auto">{benefit.title}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

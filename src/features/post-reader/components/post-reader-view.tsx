import {
  ArrowLeftIcon,
  AudioLinesIcon,
  ExternalLinkIcon,
  LockIcon,
  PaperclipIcon,
  VideoIcon,
} from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { useFormatMoney } from '@/components/common/money'
import { PostMediaPlayer } from '@/components/common/post-media-player'
import { RichBody } from '@/components/common/rich-body'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { CreatorByline } from '@/features/creator-page/server'
import type { ReaderPostData } from '@/features/post-reader/server/load-reader-post'
import type {
  FullReaderPost,
  ReaderViewer,
} from '@/features/post-reader/types/reader-post'
import type { PostRequiredTier } from '@/features/tiers'
import { Link } from '@/i18n/navigation'
import { publicPageTitle } from '@/lib/page-name'
import type { PostBody } from '@/lib/post-body'

/**
 * The gated post reader (FE-CONT-01; presentation `CreatorProfileView` post
 * cards, paywall gate `:953-997`, `.divider-paywall` and `.teaser-fade` in
 * `index.css` @ d843c3b). It renders exactly the level the backend named and
 * the keys that level carries: FULL the whole post, PARTIAL the opening the
 * server cut and the divider, TEASER the owner's preview and the gate. The
 * gate leads to the creator's Tiers tab, never to a purchase (FQ-31). Not
 * ported: likes, comments, share and single-post purchase. The byline is the
 * creator page the post belongs to (BE-CONT-13 `creatorId`, checked by the
 * loader).
 */
export function PostReaderView({
  creatorId,
  post,
  viewer,
  creator,
}: ReaderPostData) {
  const t = useTranslations('postReader')
  const format = useFormatter()

  return (
    <article className="mx-auto grid max-w-2xl gap-4">
      <Link
        href={`/creators/${creatorId}`}
        className="inline-flex w-fit items-center gap-1.5 rounded-md text-body-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ArrowLeftIcon aria-hidden className="size-4 rtl:rotate-180" />
        {t('backToPage')}
      </Link>

      <Card className="gap-0 overflow-hidden p-0">
        <header className="grid gap-2 px-5 pt-5">
          {post.access === 'FULL' ? null : (
            <Badge variant="violet">
              <LockIcon aria-hidden />
              {t('membersBadge')}
            </Badge>
          )}
          <h1 dir="auto" className="text-title font-bold text-foreground">
            {post.title}
          </h1>
          {creator ? <Byline creator={creator} /> : null}
          <p className="text-label text-muted-foreground">
            <time dateTime={post.createdAt}>
              {format.dateTime(new Date(post.createdAt), {
                dateStyle: 'medium',
              })}
            </time>
          </p>
        </header>

        {post.access === 'FULL' ? (
          <FullBody post={post} />
        ) : post.access === 'PARTIAL' ? (
          <div className="grid gap-4 px-5 pt-4 pb-5">
            {post.body ? <PostBodyText body={post.body} /> : null}
            <div
              role="separator"
              aria-label={t('dividerLabel')}
              className="flex items-center gap-3"
            >
              <span
                aria-hidden
                className="h-px flex-1 border-t-2 border-dashed border-violet-300 dark:border-violet-500/40"
              />
              <span className="rounded-full bg-violet-50 px-3 py-1 text-label font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                {t('dividerLabel')}
              </span>
              <span
                aria-hidden
                className="h-px flex-1 border-t-2 border-dashed border-violet-300 dark:border-violet-500/40"
              />
            </div>
            <PostGate
              creatorId={creatorId}
              postId={post.id}
              viewer={viewer}
              plan={post.requiredTiers[0] ?? null}
            />
          </div>
        ) : (
          <div className="grid gap-2 px-5 pt-2 pb-5">
            {post.textPreview ? (
              <div className="teaser-fade">
                <BodyText text={post.textPreview} />
              </div>
            ) : null}
            <PostGate
              creatorId={creatorId}
              postId={post.id}
              viewer={viewer}
              plan={post.requiredTiers[0] ?? null}
            />
          </div>
        )}
      </Card>
    </article>
  )
}

function Byline({ creator }: { creator: CreatorByline }) {
  const t = useTranslations('postReader')
  const title = publicPageTitle(creator)
  const name = title?.name ?? t('unnamedCreator')

  return (
    <Link
      href={`/creators/${creator.id}`}
      className="inline-flex w-fit items-center gap-2 rounded-md text-body-sm font-semibold text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Avatar className="size-7">
        {creator.avatarUrl ? (
          <AvatarImage src={creator.avatarUrl} alt="" />
        ) : null}
        <AvatarFallback className="text-caption font-bold">
          {title?.initial ?? name.slice(0, 1)}
        </AvatarFallback>
      </Avatar>
      <bdi>{name}</bdi>
    </Link>
  )
}

function PostBodyText({ body }: { body: PostBody }) {
  return (
    <RichBody body={body} className="text-body leading-8 text-foreground" />
  )
}

/** The owner's typed preview: always plain text. */
function BodyText({ text }: { text: string }) {
  return (
    <p
      dir="auto"
      className="text-body leading-8 whitespace-pre-line text-foreground"
    >
      {text}
    </p>
  )
}

function FullBody({ post }: { post: FullReaderPost }) {
  const t = useTranslations('postReader')
  // Only object-storage files carry a URL (BE-CONT-16); Arvan ones keep the
  // "playback opens soon" line.
  // A gallery post shows its images and videos in the owner's order, each with
  // its caption; older posts and servers fall back to the separate lists.
  const gallery = post.gallery.length > 0
  const unplayableVideos = gallery
    ? 0
    : post.videos.filter((v) => !v.playbackUrl).length
  const unplayableAudios = post.audios.filter((a) => !a.playbackUrl)

  return (
    <div className="grid gap-5 px-5 pt-4 pb-5">
      {post.body ? <PostBodyText body={post.body} /> : null}

      {gallery ? (
        <ul className="grid gap-4">
          {post.gallery.map((item, index) => (
            <li key={item.id} className="grid gap-2">
              {item.kind === 'image' ? (
                item.url ? (
                  <Image
                    src={item.url}
                    alt={item.caption ?? t('imageAlt', { index: index + 1 })}
                    width={1200}
                    height={900}
                    unoptimized
                    className="h-auto w-full rounded-md border border-border object-cover"
                  />
                ) : null
              ) : item.playbackUrl ? (
                <PostMediaPlayer
                  kind="video"
                  src={item.playbackUrl}
                  title={item.caption ?? post.title}
                />
              ) : (
                <MediaNotice
                  icon={<VideoIcon aria-hidden />}
                  text={t('videoUnavailable', { count: 1 })}
                />
              )}
              {item.caption ? (
                <p className="text-body-sm text-muted-foreground">
                  {item.caption}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {!gallery && post.images.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {post.images.map((image, index) =>
            image.url ? (
              <li key={image.id}>
                {/* No allowed host in `images.remotePatterns` yet: unoptimized,
                    as the creator's own pages render the same URLs. */}
                <Image
                  src={image.url}
                  alt={t('imageAlt', { index: index + 1 })}
                  width={1200}
                  height={900}
                  unoptimized
                  className="h-auto w-full rounded-md border border-border object-cover"
                />
              </li>
            ) : null
          )}
        </ul>
      ) : null}

      {(gallery ? [] : post.videos).map((video) =>
        video.playbackUrl ? (
          <PostMediaPlayer
            key={video.id}
            kind="video"
            src={video.playbackUrl}
            title={post.title}
          />
        ) : null
      )}
      {unplayableVideos > 0 ? (
        <MediaNotice
          icon={<VideoIcon aria-hidden />}
          text={t('videoUnavailable', { count: unplayableVideos })}
        />
      ) : null}
      {post.audios.map((audio) =>
        audio.playbackUrl ? (
          <PostMediaPlayer
            key={audio.id}
            kind="audio"
            src={audio.playbackUrl}
            title={post.title}
          />
        ) : null
      )}
      {unplayableAudios.length > 0 ? (
        <MediaNotice
          icon={<AudioLinesIcon aria-hidden />}
          text={
            unplayableAudios.every((audio) => audio.ready)
              ? t('audioUnavailable', { count: unplayableAudios.length })
              : t('audioProcessing')
          }
        />
      ) : null}

      {post.poll ? (
        <section
          aria-labelledby={`poll-${post.poll.id}`}
          className="grid gap-2"
        >
          <h2
            id={`poll-${post.poll.id}`}
            className="text-body font-semibold text-foreground"
          >
            {t('pollTitle')}
          </h2>
          <ul className="grid gap-2">
            {post.poll.options.map((option) => (
              <li
                key={option.id}
                dir="auto"
                className="rounded-md border border-border px-4 py-2.5 text-body text-foreground"
              >
                {option.label}
              </li>
            ))}
          </ul>
          <p className="text-caption text-muted-foreground">
            {t('pollVotingSoon')}
          </p>
        </section>
      ) : null}

      {post.links.some((link) => link.url) ? (
        <ul className="grid gap-2">
          {post.links.map((link) =>
            link.url ? (
              <li key={link.id}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                  className="inline-flex max-w-full items-center gap-1.5 text-body-sm text-link underline-offset-4 hover:underline"
                >
                  <ExternalLinkIcon aria-hidden className="size-4 shrink-0" />
                  <bdi dir="ltr" className="truncate">
                    {link.url}
                  </bdi>
                </a>
              </li>
            ) : null
          )}
        </ul>
      ) : null}

      {post.attachments.some((file) => file.url) ? (
        <section className="grid gap-2">
          <h2 className="text-body font-semibold text-foreground">
            {t('attachmentsTitle')}
          </h2>
          <ul className="grid gap-2">
            {post.attachments.map((file, index) =>
              file.url ? (
                <li key={file.id}>
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-body-sm text-link underline-offset-4 hover:underline"
                  >
                    <PaperclipIcon aria-hidden className="size-4 shrink-0" />
                    {t('attachment', { index: index + 1 })}
                  </a>
                </li>
              ) : null
            )}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function MediaNotice({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-md bg-muted px-4 py-3 text-body-sm text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
      {icon}
      {text}
    </p>
  )
}

/**
 * The paywall gate (presentation `:953-997`). Its only action is the
 * creator's Tiers tab: there is no single-post purchase (FQ-31), and joining
 * opens from that tab once checkout exists (FE-PAY-01). A visitor who is
 * already a member is offered sign-in, back to this post: the anonymous read
 * never unlocks (FQ-33 option A). The title and the action name `plan`, the
 * cheapest of `requiredTiers` (BE-CONT-17), and its price, as the design's
 * gate does; without one (`GET /content/:id` sends none) the tier-less text.
 */
function PostGate({
  creatorId,
  postId,
  viewer,
  plan,
}: {
  creatorId: number
  postId: number
  viewer: ReaderViewer
  plan: PostRequiredTier | null
}) {
  const t = useTranslations('postReader.gate')
  const formatMoney = useFormatMoney()
  const planName = (chunks: ReactNode) => <bdi>{chunks}</bdi>

  return (
    <section
      aria-labelledby="post-gate-title"
      className="grid gap-3.5 rounded-md border border-violet-200 bg-violet-50/60 p-5 dark:border-violet-500/20 dark:bg-violet-500/10"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-violet-600 text-white">
          <LockIcon aria-hidden className="size-3.5" />
        </span>
        <h2
          id="post-gate-title"
          className="text-body-sm font-bold text-violet-900 dark:text-violet-200"
        >
          {plan
            ? t.rich('titleTier', { title: plan.title, plan: planName })
            : t('title')}
        </h2>
      </div>
      <p className="text-body-sm text-muted-foreground">{t('body')}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button asChild className="h-auto min-h-10 whitespace-normal">
          <Link
            href={{
              pathname: `/creators/${creatorId}`,
              query: { tab: 'tiers' },
            }}
          >
            {plan ? (
              // One span, so the button's flex gap does not split the sentence.
              <span>
                {t.rich('joinTier', {
                  title: plan.title,
                  price: formatMoney(plan.priceToman),
                  plan: planName,
                })}
              </span>
            ) : (
              t('seeTiers')
            )}
          </Link>
        </Button>
        {viewer === 'anonymous' ? (
          <Button asChild variant="ghost">
            <Link
              href={{
                pathname: '/auth',
                query: { returnTo: `/creators/${creatorId}/posts/${postId}` },
              }}
            >
              {t('signIn')}
            </Link>
          </Button>
        ) : null}
      </div>
    </section>
  )
}

import { LockIcon } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { type ReactNode, useId } from 'react'

import { useFormatMoney } from '@/components/common/money'
import { RichBody } from '@/components/common/rich-body'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CopyLinkButton } from '@/features/creator-page/components/copy-link-button'
import { OpenTabButton } from '@/features/creator-page/components/creator-tabs'
import {
  type CreatorPostLink,
  creatorPostHref,
} from '@/features/creator-page/lib/sources'
import type { CreatorPost } from '@/features/creator-page/types/creator-page'
import { Link } from '@/i18n/navigation'

export type PostAuthor = {
  name: string
  initial: string
  avatarUrl: string | null
}

/**
 * One post of the page's list (presentation `CreatorProfileView` :1546-1794
 * @ af4966f). It renders exactly the level the server named and the keys
 * that level carries: FULL its body, PARTIAL the opening the server cut,
 * TEASER the owner's preview; both gated levels fade it and show the gate,
 * whose action opens the Tiers tab. The title leads to the post page (or the
 * editor before publication, `link`). The footer has the design's «copy
 * post link» and, when gated, «locked content». The badge, the gate's title
 * and its action name the cheapest plan of `requiredTiers` (BE-CONT-17, the
 * design's single `tier`) and its price; with none, the tier-less wording,
 * never the design's «ویژه» stand-in. The action opens the Tiers tab until
 * checkout exists (FE-PAY-01). Not in any contract, so not shown: the
 * single-post purchase, likes, comments and bookmarks (FQ-40).
 */
export function CreatorPostCard({
  post,
  creatorId,
  author,
  link = 'reader',
  shareUrl = null,
  gateHref = null,
  bodySlot,
}: {
  post: CreatorPost
  creatorId: number
  author: PostAuthor
  link?: CreatorPostLink
  /** The post's absolute reader address; `null` hides the share button. */
  shareUrl?: string | null
  /**
   * Where the gate's action goes when the card is not inside a creator page
   * (the feed, FE-FEED-01); `null` opens the page's Tiers tab in place.
   */
  gateHref?: string | null
  /**
   * Shown in place of the body the server sent (the composer's preview of a
   * draft, FE-POST-12); `undefined` renders the post's own body.
   */
  bodySlot?: ReactNode
}) {
  const t = useTranslations('creatorPage.posts')
  const tPage = useTranslations('creatorPage')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const gateTitleId = useId()
  const href = creatorPostHref(creatorId, post.id, link)
  const gated = post.access !== 'FULL'
  // The server lists the plans cheapest first; the design names one.
  const plan = post.requiredTiers[0] ?? null
  const planName = (chunks: ReactNode) => <bdi>{chunks}</bdi>
  // TEASER: the owner's typed preview, plain text. FULL and PARTIAL: the
  // body as the server sent it (PARTIAL already cut at the paywall).
  const shown =
    post.access === 'TEASER'
      ? post.textPreview
        ? { format: 'plain' as const, text: post.textPreview }
        : null
      : post.body

  return (
    <Card className="gap-0 overflow-hidden p-5 shadow-none">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="size-9 rounded-md border bg-ink-100 dark:bg-ink-800">
          {author.avatarUrl ? (
            <AvatarImage
              src={author.avatarUrl}
              alt=""
              className="object-cover"
            />
          ) : null}
          <AvatarFallback className="rounded-none bg-cover-brand text-label font-bold text-white">
            {author.initial}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <b className="block truncate text-body-sm font-bold text-foreground">
            <bdi>{author.name}</bdi>
          </b>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
            <time dateTime={post.createdAt}>
              {format.dateTime(new Date(post.createdAt), {
                dateStyle: 'medium',
              })}
            </time>
            <span aria-hidden>·</span>
            <span
              className={
                gated ? 'font-medium text-ink-700 dark:text-ink-200' : undefined
              }
            >
              {plan
                ? t.rich('tierBadge', { title: plan.title, plan: planName })
                : gated
                  ? t('membersBadge')
                  : t('freeBadge')}
            </span>
          </div>
        </div>
      </div>

      <h2
        dir="auto"
        className="mt-3.5 text-subtitle leading-snug font-bold text-foreground"
      >
        <Link
          href={href}
          className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {post.title}
        </Link>
      </h2>

      {bodySlot !== undefined ? (
        <div className={gated ? 'mt-2 teaser-fade' : 'mt-2'}>{bodySlot}</div>
      ) : shown ? (
        <div className={gated ? 'mt-2 teaser-fade' : 'mt-2'}>
          <RichBody
            body={shown}
            // Headings in a card read at body size: the card's title is the
            // heading that matters here.
            className="text-body leading-[1.85] text-ink-700 dark:text-ink-200 [&_h2]:mt-2 [&_h2]:text-body [&_h3]:mt-2 [&_h3]:text-body"
          />
        </div>
      ) : null}

      {gated ? (
        <section
          aria-labelledby={gateTitleId}
          className="mt-3 rounded-md border border-input bg-muted/70 p-4 dark:bg-white/3"
        >
          <div className="flex items-center gap-2.5 text-body-sm font-bold text-foreground">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-inverse text-inverse-foreground">
              <LockIcon aria-hidden className="size-4" />
            </span>
            <p id={gateTitleId}>
              {plan
                ? t.rich('gateTitleTier', { title: plan.title, plan: planName })
                : t('gateTitle')}
            </p>
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            {/* One span, so the button's flex gap does not split the
                sentence; it wraps rather than overflow the card when a long
                plan name does not fit a phone's width. */}
            {gateHref ? (
              <Button
                asChild
                size="sm"
                className="h-auto min-h-9 max-w-full py-1.5 whitespace-normal"
              >
                <Link href={gateHref}>
                  {plan ? (
                    <span>
                      {t.rich('joinTier', {
                        title: plan.title,
                        price: formatMoney(plan.priceToman),
                        plan: planName,
                      })}
                    </span>
                  ) : (
                    tPage('join')
                  )}
                </Link>
              </Button>
            ) : (
              <OpenTabButton
                tab="tiers"
                size="sm"
                className="h-auto min-h-9 max-w-full py-1.5 whitespace-normal"
              >
                {plan ? (
                  <span>
                    {t.rich('joinTier', {
                      title: plan.title,
                      price: formatMoney(plan.priceToman),
                      plan: planName,
                    })}
                  </span>
                ) : (
                  tPage('join')
                )}
              </OpenTabButton>
            )}
          </div>
        </section>
      ) : null}

      {shareUrl || gated ? (
        <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3.5">
          <div className="flex items-center gap-1.5">
            {shareUrl ? (
              <CopyLinkButton
                url={shareUrl}
                label={t('copyPostLink')}
                iconOnly
                size="icon-sm"
                className="size-8 border-border bg-card text-muted-foreground shadow-none hover:text-foreground dark:bg-ink-800/60 [&_svg]:size-3.5"
                messages={{
                  copied: t('postLinkCopied'),
                  failed: t('postLinkFailed'),
                }}
              />
            ) : null}
          </div>
          {gated ? (
            <span className="text-caption text-ink-400 dark:text-ink-500">
              {t('lockedContent')}
            </span>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}

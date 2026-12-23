'use client'

import { useEffect, useRef, useState } from 'react'
import { DOMSerializer } from '@tiptap/pm/model'
import { Eye } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { richBodyClass } from '@/components/common/rich-body'
import { AppDialog } from '@/components/ui/app-dialog'
import { Button } from '@/components/ui/button'
import {
  CreatorPostCard,
  type PostAuthor,
} from '@/features/creator-page/components/creator-post-card'
import type { CreatorPost } from '@/features/creator-page/types/creator-page'
import {
  paywallPositionOf,
  type PostDraft,
} from '@/features/posts/lib/post-draft'
import { isAllowedHref } from '@/features/posts/lib/rich-body'
import { partsToDoc, richEditorSchema } from '@/features/posts/lib/rich-editor'
import type { PostRequiredTier } from '@/features/tiers'
import { useTiersQuery } from '@/features/tiers/client'
import { cn } from '@/lib/utils'

type View = 'member' | 'visitor'

type Props = {
  viewerId: number
  open: boolean
  onClose: () => void
  draft: PostDraft
  author: PostAuthor
  creatorId: number
  /** When the post was published or created; now for a new one. */
  createdAt: string
  publishLabel: string
  publishDisabled: boolean
  onPublish: () => void
}

/**
 * «پیش‌نمایش استاندارد پست» (`ComposerView.tsx:2014-2095` @ a20b536): the
 * draft in the card the feed and the public page use (`CreatorPostCard`),
 * with the design's member / visitor switch when the post is gated. The
 * visitor view mirrors what the access policy will send: the part before the
 * divider (PARTIAL) when there is one, otherwise the owner's teaser
 * (TEASER). It is a picture of the draft, so the card is inert. The draft's
 * body is built through the editor's schema and serialised to DOM nodes,
 * never set as an HTML string.
 */
export function PostPreviewDialog({
  viewerId,
  open,
  onClose,
  draft,
  author,
  creatorId,
  createdAt,
  publishLabel,
  publishDisabled,
  onPublish,
}: Props) {
  const t = useTranslations('posts.composer.preview')
  const [view, setView] = useState<View>('member')
  // The access panel's own read: the same key, so no second request.
  const tiers = useTiersQuery(viewerId)
  const paywalled = paywallPositionOf(draft) !== null
  const gatesSomething = draft.access !== 'free' || paywalled
  const shownView: View = gatesSomething ? view : 'member'

  const picked =
    draft.access === 'tiers' && draft.tiers.mode === 'pick'
      ? draft.tiers.ids
      : []
  const requiredTiers: PostRequiredTier[] = (tiers.data ?? [])
    .filter((tier) => picked.includes(tier.id))
    .sort((a, b) => a.priceToman - b.priceToman)
    .map((tier) => ({
      id: tier.id,
      title: tier.title,
      priceToman: tier.priceToman,
    }))

  const base = {
    id: 0,
    title: draft.title.trim(),
    createdAt,
    requiredTiers,
  }
  const post: CreatorPost =
    shownView === 'member'
      ? { ...base, access: 'FULL', body: null }
      : paywalled
        ? { ...base, access: 'PARTIAL', body: null }
        : {
            ...base,
            access: 'TEASER',
            textPreview: draft.textPreview.trim() || null,
          }
  const bodyHtml =
    post.access === 'FULL'
      ? draft.before + (draft.after ?? '')
      : post.access === 'PARTIAL'
        ? draft.before
        : null

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      closeLabel={t('close')}
      size="xl"
      title={t('title')}
      subtitle={t('subtitle')}
      icon={<Eye aria-hidden className="size-4" />}
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('back')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={publishDisabled}
            onClick={onPublish}
          >
            {publishLabel}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {gatesSomething ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/70 px-3.5 py-2.5">
            <span className="text-label font-semibold text-foreground">
              {t('viewLabel')}
            </span>
            <div
              role="group"
              aria-label={t('viewLabel')}
              className="inline-flex rounded-md border bg-card p-0.5"
            >
              {(['member', 'visitor'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className={cn(
                    'cursor-pointer rounded-sm px-3 py-1.5 text-label font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                    view === option
                      ? 'bg-inverse text-inverse-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t(`${option}View`)}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div inert className="rounded-md border bg-card px-5 py-1">
          <CreatorPostCard
            post={post}
            creatorId={creatorId}
            author={author}
            link="editor"
            gateHref="/posts"
            bodySlot={
              bodyHtml === null ? undefined : (
                <DraftBody
                  html={bodyHtml}
                  className="text-body leading-[1.85] text-ink-700 dark:text-ink-200 [&_h2]:mt-2 [&_h2]:text-body [&_h3]:mt-2 [&_h3]:text-body"
                />
              )
            }
          />
        </div>
      </div>
    </AppDialog>
  )
}

/**
 * The draft's HTML parsed by the editor's schema (the Q-83 allow-list) and
 * serialised to DOM nodes: nothing outside the allow-list survives, and a
 * link with a scheme the server would refuse loses its address.
 */
function DraftBody({ html, className }: { html: string; className: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const schema = richEditorSchema()
    const doc = partsToDoc({ before: html, after: null }, schema)
    const fragment = DOMSerializer.fromSchema(schema).serializeFragment(
      doc.content,
      { document }
    )
    fragment.querySelectorAll('a').forEach((link) => {
      const href = link.getAttribute('href')
      if (!href || !isAllowedHref(href)) link.removeAttribute('href')
    })
    node.replaceChildren(fragment)
  }, [html])
  return <div ref={ref} dir="auto" className={cn(richBodyClass, className)} />
}

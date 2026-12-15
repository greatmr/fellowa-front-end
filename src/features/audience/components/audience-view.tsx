'use client'

import { ArrowUpLeft } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  useAudienceListQuery,
  useBlockedListQuery,
  useUnblockMemberMutation,
} from '@/features/audience/api/audience-hooks'
import {
  AddBlockDialog,
  BlockConfirmDialog,
} from '@/features/audience/components/block-dialogs'
import { BlockedTab } from '@/features/audience/components/blocked-tab'
import { MemberDetailDialog } from '@/features/audience/components/member-detail-dialog'
import { useMemberName } from '@/features/audience/components/member-identity'
import { RelationshipTab } from '@/features/audience/components/relationship-tab'
import { canBlock } from '@/features/audience/lib/can-block'
import { MAX_PAGE_SIZE } from '@/features/audience/schemas/audience'
import type {
  AudienceFilters,
  AudienceMember,
  MemberIdentity as Identity,
} from '@/features/audience/types/audience'
import { AliasRequiredNotice, useTiersQuery } from '@/features/tiers'
import { Link } from '@/i18n/navigation'
import { isOneOf } from '@/lib/utils'

/**
 * The design's tabs with `FEATURES` on at `cfc9734`: benefits, exit surveys
 * and refunds are off (and out of scope, FQ-13); the blocked tab is on.
 */
const TABS = ['relationship', 'blocked'] as const
type Tab = (typeof TABS)[number]

/**
 * The whole audience, unfiltered: its `total` is the relationship tab's
 * count, and its rows are who the "block a user" dialog can pick (the
 * design lists the audience there, `:2983-2996`). The first 100 only.
 */
const EVERYONE: AudienceFilters = { sort: 'ltv' }

/**
 * Audience (FE-AUD-01; presentation `AudienceView.tsx` +
 * `AudienceFilterModal.tsx` @ `cfc9734`; header @ `4de7f73`): the relationship
 * table and the blocked list of the signed-in account's own page. `hasPage` is
 * whether the account has chosen its address (a page exists only then):
 * without one the back-end answers empty lists, so the address step is offered
 * instead.
 */
export function AudienceView({
  viewerId,
  hasPage,
}: {
  viewerId: number
  hasPage: boolean
}) {
  const t = useTranslations('audience')

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title-sm font-bold text-foreground">
            {t('title')}
          </h1>
          <p className="mt-1 text-label text-muted-foreground">
            {t('description')}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/payouts?tab=subscriptions">
            <ArrowUpLeft aria-hidden className="size-3.5 ltr:-scale-x-100" />
            {t('openReports')}
          </Link>
        </Button>
      </div>
      {hasPage ? null : (
        <div className="mb-4">
          <AliasRequiredNotice returnTo="/audience" body={t('pageRequired')} />
        </div>
      )}
      <AudienceTabs viewerId={viewerId} />
    </div>
  )
}

function AudienceTabs({ viewerId }: { viewerId: number }) {
  const t = useTranslations('audience')
  const format = useFormatter()
  const memberName = useMemberName()
  const [tab, setTab] = useState<Tab>('relationship')
  const [confirmMember, setConfirmMember] = useState<Identity | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [detailRow, setDetailRow] = useState<AudienceMember | null>(null)

  const everyone = useAudienceListQuery(viewerId, EVERYONE, MAX_PAGE_SIZE)
  const blocked = useBlockedListQuery(viewerId, '')
  const tiersQuery = useTiersQuery(viewerId)
  const unblock = useUnblockMemberMutation(viewerId)

  // A failed tier read leaves only "all" and "no plan" in the plan filter.
  const tiers = (tiersQuery.data ?? []).map((tier) => ({
    id: tier.id,
    title: tier.title,
    priceToman: tier.priceToman,
  }))
  const candidates = (everyone.data?.pages[0]?.items ?? [])
    .filter(canBlock)
    .map((row) => row.member)

  // The reason lives on the blocked list, not on the audience row; only its
  // first page is read here.
  const detailBlockReason = detailRow
    ? blocked.data?.pages[0]?.items.find(
        (item) => item.member.id === detailRow.member.id
      )?.reason
    : undefined

  function unblockMember(member: Identity) {
    if (unblock.isPending) return
    const done = () =>
      toast.success(t('block.unblocked', { name: memberName(member) }))
    unblock.mutate(member.id, {
      onSuccess: done,
      onError: (error) => {
        // Already unblocked (another tab): the list is read again anyway.
        if (error.code === 'SUB_BLOCK_NOT_FOUND') done()
        else if (error.status === 401) toast.error(t('sessionExpired'))
        else toast.error(t('block.unblockFailed'))
      },
    })
  }

  const counts: Record<Tab, number | undefined> = {
    relationship: everyone.data?.pages[0]?.total,
    blocked: blocked.data?.pages[0]?.total,
  }

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        if (isOneOf(TABS, value)) setTab(value)
      }}
      className="gap-6"
    >
      <TabsList
        aria-label={t('tabs.label')}
        className="no-scrollbar h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0"
      >
        {TABS.map((value) => {
          const count = counts[value]
          // The blocked count shows only when there is one (`:1102`).
          const showCount =
            count !== undefined && (value === 'relationship' || count > 0)
          return (
            <TabsTrigger
              key={value}
              value={value}
              className="group relative flex-none gap-2 rounded-none border-0 px-4 py-2.5 text-body font-normal text-muted-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-medium data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:bg-foreground"
            >
              {t(`tabs.${value}`)}
              {showCount ? (
                <span
                  className={
                    value === 'blocked'
                      ? 'rounded-sm bg-red-50 px-1.5 py-0.5 text-caption font-semibold text-red-600 dark:bg-red-500/15 dark:text-red-300'
                      : 'rounded-sm bg-ink-100 px-1.5 py-0.5 text-caption font-semibold text-ink-600 dark:bg-white/10 dark:text-ink-300'
                  }
                >
                  {format.number(count ?? 0)}
                </span>
              ) : null}
            </TabsTrigger>
          )
        })}
      </TabsList>

      <TabsContent value="relationship">
        <RelationshipTab
          viewerId={viewerId}
          tiers={tiers}
          onBlock={setConfirmMember}
          onUnblock={unblockMember}
          onDetails={setDetailRow}
        />
      </TabsContent>
      <TabsContent value="blocked">
        <BlockedTab
          viewerId={viewerId}
          onAdd={() => setAddOpen(true)}
          onUnblock={unblockMember}
          unblockingId={unblock.isPending ? (unblock.variables ?? null) : null}
        />
      </TabsContent>

      <MemberDetailDialog
        row={detailRow}
        blockReason={detailBlockReason}
        onClose={() => setDetailRow(null)}
        onBlock={setConfirmMember}
        onUnblock={unblockMember}
      />
      <BlockConfirmDialog
        viewerId={viewerId}
        member={confirmMember}
        onClose={() => setConfirmMember(null)}
      />
      <AddBlockDialog
        viewerId={viewerId}
        open={addOpen}
        onClose={() => setAddOpen(false)}
        candidates={candidates}
      />
    </Tabs>
  )
}

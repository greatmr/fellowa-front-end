'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { AppDialog } from '@/components/ui/app-dialog'
import { Button } from '@/components/ui/button'
import { useCancelMembershipMutation } from '@/features/memberships/api/memberships-hooks'
import { DATE_FORMAT } from '@/features/memberships/lib/date-format'
import type { SupporterMembership } from '@/features/memberships/types/memberships'
import { publicPageTitle } from '@/lib/page-name'

/**
 * «لغو عضویت ماهانه» (presentation `SupporterPaymentsView.tsx:722-761`):
 * `POST /subscription/memberships/:id/cancel`. The membership stays until
 * the end of its period; the toast's date is the one the server answered.
 * While the request runs the dialog stays open, so its answer is for it.
 */
export function CancelMembershipDialog({
  viewerId,
  membership,
  onClose,
}: {
  viewerId: number
  membership: SupporterMembership | null
  onClose: () => void
}) {
  const t = useTranslations('memberships')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const cancel = useCancelMembershipMutation(viewerId)

  const formatDate = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), DATE_FORMAT) : '—'
  const pageName = (row: SupporterMembership) =>
    publicPageTitle(row.page)?.name ?? t('cancel.thisCreator')

  function close() {
    if (!cancel.isPending) onClose()
  }

  function confirm() {
    if (!membership || cancel.isPending) return
    const row = membership
    cancel.mutate(row.id, {
      onSuccess: (result) => {
        toast.info(
          t('cancel.done', {
            page: pageName(row),
            date: formatDate(result.endsAt ?? row.endsAt),
          })
        )
        onClose()
      },
      onError: (error) => {
        if (error.status === 401) toast.error(t('sessionExpired'))
        else if (error.code === 'SUB_MEMBERSHIP_ENDED')
          toast.error(t('cancel.ended'))
        else toast.error(t('cancel.failed'))
      },
    })
  }

  const strong = (chunks: ReactNode) => (
    <strong className="font-semibold text-foreground">{chunks}</strong>
  )

  return (
    <AppDialog
      open={membership !== null}
      onClose={close}
      closeLabel={tCommon('close')}
      size="sm"
      title={t('cancel.title')}
      bodyClassName="space-y-3 text-body-sm leading-6 text-muted-foreground"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={cancel.isPending}
            onClick={close}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={cancel.isPending}
            onClick={confirm}
          >
            {t('cancel.confirm')}
          </Button>
        </>
      }
    >
      {membership ? (
        <>
          <p>
            {t.rich('cancel.body', {
              tier: membership.tier.title,
              page: pageName(membership),
              b: (chunks) => strong(<bdi>{chunks}</bdi>),
            })}
          </p>
          <p className="rounded-md border bg-muted/70 px-3.5 py-2.5 text-label text-muted-foreground">
            {t('cancel.note', { date: formatDate(membership.endsAt) })}
          </p>
        </>
      ) : null}
    </AppDialog>
  )
}

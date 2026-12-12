'use client'

import { Ban, UserPlus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { AppDialog } from '@/components/ui/app-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useBlockMemberMutation } from '@/features/audience/api/audience-hooks'
import {
  MemberIdentity,
  useMemberName,
} from '@/features/audience/components/member-identity'
import { BLOCK_REASON_MAX } from '@/features/audience/schemas/audience'
import type { MemberIdentity as Identity } from '@/features/audience/types/audience'

/**
 * `POST /subscription/block` with the reason, if any. The toast is the
 * design's (`AudienceView.tsx:349`); a 404 means the person can no longer be
 * blocked (Q-25: not a follower, not a current member).
 */
function useBlock(viewerId: number) {
  const t = useTranslations('audience')
  const memberName = useMemberName()
  const block = useBlockMemberMutation(viewerId)

  function submit(member: Identity, reason: string, onDone: () => void) {
    if (block.isPending) return
    const blockReason = reason.trim()
    block.mutate(
      { userId: member.id, ...(blockReason ? { blockReason } : {}) },
      {
        onSuccess: () => {
          toast.info(t('block.done', { name: memberName(member) }))
          onDone()
        },
        onError: (error) => {
          if (error.status === 401) toast.error(t('sessionExpired'))
          else if (error.code === 'SUB_FOLLOW_NOT_FOUND')
            toast.error(t('block.notEligible'))
          else toast.error(t('block.failed'))
        },
      }
    )
  }

  return { submit, pending: block.isPending }
}

function BlockDialogFrame({
  open,
  onClose,
  title,
  icon,
  onSubmit,
  submitLabel,
  submitDisabled,
  pending,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  icon: ReactNode
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  submitLabel: string
  submitDisabled: boolean
  /** While the request runs the dialog stays open, so its answer is for it. */
  pending: boolean
  children: ReactNode
}) {
  const tCommon = useTranslations('common')
  return (
    <AppDialog
      open={open}
      onClose={() => !pending && onClose()}
      closeLabel={tCommon('close')}
      size="sm"
      title={title}
      icon={icon}
      iconClassName="text-red-500"
      onSubmit={onSubmit}
      bodyClassName="space-y-4"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onClose}
          >
            {tCommon('cancel')}
          </Button>
          <Button type="submit" variant="destructive" disabled={submitDisabled}>
            <Ban className="size-3.5" aria-hidden />
            {submitLabel}
          </Button>
        </>
      }
    >
      {children}
    </AppDialog>
  )
}

function ReasonField({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  const t = useTranslations('audience.block')
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-label font-semibold">
        {t('reason')}
      </Label>
      <Textarea
        id={id}
        rows={3}
        maxLength={BLOCK_REASON_MAX}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </div>
  )
}

/**
 * «تایید مسدودسازی کاربر» from a row's menu (`AudienceView.tsx:2847-2908`),
 * for the person on that row. The consequence sentence (`:2891`) keeps the
 * clauses the server enforces (no private message: `CHAT_BLOCKED`; no plan:
 * `SUB_MEMBERSHIP_BLOCKED`) and leaves out «ثبت دیدگاه» and «پرداخت انعام»: a
 * blocked payer keeps FULL access and can still comment (Q-23, Q-26), and no
 * tip exists. The reason starts empty instead of the design's stock
 * sentence, which would be stored as the owner's reason.
 */
export function BlockConfirmDialog({
  viewerId,
  member,
  onClose,
}: {
  viewerId: number
  member: Identity | null
  onClose: () => void
}) {
  const t = useTranslations('audience.block')
  const { submit, pending } = useBlock(viewerId)
  const [reason, setReason] = useState('')

  function close() {
    setReason('')
    onClose()
  }

  return (
    <BlockDialogFrame
      open={member !== null}
      onClose={close}
      title={t('confirmTitle')}
      icon={<Ban className="size-4" />}
      submitLabel={t('confirm')}
      submitDisabled={pending}
      pending={pending}
      onSubmit={(event) => {
        event.preventDefault()
        if (member) submit(member, reason, close)
      }}
    >
      {member ? (
        <>
          <div className="rounded-md border border-red-500/20 bg-red-50/60 p-3 dark:border-red-500/30 dark:bg-red-500/10">
            <MemberIdentity
              member={member}
              avatarClassName="size-10 rounded-md"
            />
          </div>
          <p className="text-label leading-relaxed text-ink-600 dark:text-ink-300">
            {t('consequence')}
          </p>
          <ReasonField
            id="block-confirm-reason"
            value={reason}
            onChange={setReason}
            placeholder={t('reasonPlaceholderConfirm')}
          />
        </>
      ) : null}
    </BlockDialogFrame>
  )
}

/**
 * «مسدود کردن کاربر» from the blocked tab (`AudienceView.tsx:2911-3018`):
 * only the "pick from the audience" mode. Blocking any username waits on
 * FQ-46, so the mode switch and the custom fields are not built.
 */
export function AddBlockDialog({
  viewerId,
  open,
  onClose,
  candidates,
}: {
  viewerId: number
  open: boolean
  onClose: () => void
  /** People who can be blocked: not blocked, and following or a member now. */
  candidates: readonly Identity[]
}) {
  const t = useTranslations('audience')
  const memberName = useMemberName()
  const { submit, pending } = useBlock(viewerId)
  const [pickedId, setPickedId] = useState<string>('')
  const [reason, setReason] = useState('')

  // The design preselects the first person (`:424-428`).
  // A pick that left the list (a refetch) clears rather than falling back.
  const selected = pickedId
    ? (candidates.find((m) => String(m.id) === pickedId) ?? null)
    : (candidates[0] ?? null)

  function close() {
    setPickedId('')
    setReason('')
    onClose()
  }

  return (
    <BlockDialogFrame
      open={open}
      onClose={close}
      title={t('block.addTitle')}
      icon={<UserPlus className="size-4" />}
      submitLabel={t('block.add')}
      submitDisabled={pending || selected === null}
      pending={pending}
      onSubmit={(event) => {
        event.preventDefault()
        if (selected) submit(selected, reason, close)
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="block-pick" className="text-label font-semibold">
          {t('block.pick')}
        </Label>
        <Select
          value={selected ? String(selected.id) : ''}
          onValueChange={setPickedId}
          disabled={candidates.length === 0}
        >
          <SelectTrigger id="block-pick" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {candidates.map((member) => (
              <SelectItem key={member.id} value={String(member.id)}>
                {member.displayName && member.alias
                  ? t('member.pickOption', {
                      name: member.displayName,
                      alias: member.alias,
                    })
                  : memberName(member)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <ReasonField
        id="block-add-reason"
        value={reason}
        onChange={setReason}
        placeholder={t('block.reasonPlaceholderAdd')}
      />
    </BlockDialogFrame>
  )
}

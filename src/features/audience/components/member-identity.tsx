'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import type { MemberIdentity as Identity } from '@/features/audience/types/audience'
import { httpUrlOrNull } from '@/lib/url'
import { cn } from '@/lib/utils'

/**
 * The name the owner is shown: the display name, else `@alias`, else a
 * neutral word (a deleted account has neither, Q-63).
 */
export function useMemberName() {
  const t = useTranslations('audience.member')
  return (member: Identity) =>
    member.displayName ?? (member.alias ? `@${member.alias}` : t('unnamed'))
}

/**
 * Avatar, name and `@alias` (presentation `AudienceView.tsx:2420-2445`,
 * `:2056-2069`). No email (FQ-45 (a)).
 */
export function MemberIdentity({
  member,
  badge,
  avatarClassName,
}: {
  member: Identity
  /** Beside the name, e.g. the "blocked" badge. */
  badge?: ReactNode
  avatarClassName?: string
}) {
  const name = useMemberName()(member)
  const avatar = httpUrlOrNull(member.avatar)

  return (
    <div className="flex items-center gap-2.5">
      <Avatar className={cn('size-8', avatarClassName)}>
        {avatar ? (
          <AvatarImage src={avatar} alt="" className="object-cover" />
        ) : null}
        <AvatarFallback className="text-caption font-bold">
          {name.replace(/^@/, '').slice(0, 1)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <bdi className="truncate">{name}</bdi>
          {badge}
        </div>
        {member.displayName && member.alias ? (
          <span className="font-mono text-caption text-ink-400" dir="ltr">
            @{member.alias}
          </span>
        ) : null}
      </div>
    </div>
  )
}

'use client'

import { useTranslations } from 'next-intl'

import { Badge } from '@/components/ui/badge'
import type { AudienceMember } from '@/features/audience/types/audience'

/** The plan badge (`relTagBadge`, `:979-988`): tier and status in one. */
export function PlanBadge({ row }: { row: AudienceMember }) {
  const t = useTranslations('audience.status')
  if (row.status === 'follower' || row.tier === null) {
    return <Badge variant="neutral">{t('follower')}</Badge>
  }
  return (
    <Badge variant={row.status === 'active' ? 'violet' : 'red'}>
      {t(row.status, { tier: row.tier.title })}
    </Badge>
  )
}

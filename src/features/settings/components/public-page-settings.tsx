'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'

import { Switch } from '@/components/ui/switch'
import { updateOwnAboutAction } from '@/features/creator-page/server/profile-actions'

/**
 * The «نمایش آمار صفحه» switch (FE-SET-02; presentation `SettingsView`
 * :182-221 @ cfc9734). It writes the same `showPublicStats` field as the
 * edit-profile dialog (`PUT /user/about`), so the page has one source for it.
 * The switch moves at once and goes back when the save fails.
 */
export function PublicPageSettings({
  viewerId,
  initial,
}: {
  viewerId: number
  initial: boolean
}) {
  const t = useTranslations('settings')
  const [checked, setChecked] = useState(initial)
  const [pending, startTransition] = useTransition()

  function change(next: boolean) {
    const previous = checked
    setChecked(next)
    startTransition(async () => {
      const result = await updateOwnAboutAction(viewerId, {
        showPublicStats: next,
      })
      if (result.ok) {
        toast.success(t(next ? 'publicPage.statsOn' : 'publicPage.statsOff'))
        return
      }
      setChecked(previous)
      toast.error(result.status === 401 ? t('sessionExpired') : t('saveFailed'))
    })
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-md border bg-ink-50 px-4 py-3.5 dark:bg-ink-800/40">
      <div className="min-w-0">
        <p className="text-body font-semibold">{t('publicPage.statsLabel')}</p>
        <p className="mt-0.5 text-label text-muted-foreground">
          {t('publicPage.statsHint')}
        </p>
      </div>
      <Switch
        checked={checked}
        disabled={pending}
        onCheckedChange={change}
        aria-label={t('publicPage.statsAria')}
      />
    </div>
  )
}

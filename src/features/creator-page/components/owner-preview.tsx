'use client'

import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { createContext, type ReactNode, use, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'

type PreviewState = { previewing: boolean; toggle: () => void }

const PreviewContext = createContext<PreviewState | null>(null)

/**
 * The owner's "visitor view" switch on their own page (presentation
 * `CreatorProfileView` :168-169, 719-735 @ af4966f). A display switch only:
 * both renderings are already on the page, made by the server from data the
 * owner has, and nothing is fetched or unlocked by switching. The posts are
 * the same either way, because the owner's list is already the anonymous
 * projection (BE-LAND-10). Not kept in the URL: each visit opens in the
 * owner's view, as in the prototype.
 */
export function OwnerPreviewProvider({ children }: { children: ReactNode }) {
  const [previewing, setPreviewing] = useState(false)
  const value = useMemo(
    () => ({ previewing, toggle: () => setPreviewing((value) => !value) }),
    [previewing]
  )
  return <PreviewContext value={value}>{children}</PreviewContext>
}

/**
 * Renders `owner` normally and `visitor` while the owner previews the page
 * as a visitor. Outside a provider (a visitor's page) it renders `visitor`.
 */
export function ByPerspective({
  owner,
  visitor,
}: {
  owner: ReactNode
  visitor: ReactNode
}) {
  const state = use(PreviewContext)
  return state && !state.previewing ? owner : visitor
}

/** The owner bar's toggle between the owner's view and the visitor's (:719-735, h-8). */
export function OwnerPreviewToggle() {
  const t = useTranslations('creatorPage.preview')
  const state = use(PreviewContext)
  if (!state) return null

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="h-8 border-input bg-card px-3 text-ink-700 shadow-none has-[>svg]:px-3 dark:bg-ink-900 dark:text-ink-200"
      onClick={state.toggle}
    >
      {state.previewing ? (
        <EyeOffIcon aria-hidden className="size-3.5" />
      ) : (
        <EyeIcon aria-hidden className="size-3.5" />
      )}
      {state.previewing ? t('backToOwner') : t('asVisitor')}
    </Button>
  )
}

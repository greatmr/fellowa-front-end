'use client'

import { useId, useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { AppDialog } from '@/components/ui/app-dialog'
import { Input } from '@/components/ui/input'
import { CharCount } from '@/features/tiers/components/char-count'
import { roleTitle } from '@/features/tiers/lib/role-title'
import { MAX_BENEFIT_TITLE } from '@/features/tiers/schemas/tier'
import type { TierRole } from '@/features/tiers/types/tier'

export type BenefitPickerRequest =
  { kind: 'add' } | { kind: 'edit'; index: number; title: string }

type RolesState = {
  data: TierRole[] | undefined
  isPending: boolean
  isError: boolean
  refetch: () => unknown
}

type Props = {
  request: BenefitPickerRequest | null
  roles: RolesState
  /** `roleId` `null` is a custom benefit (BE-TIER-06). */
  onAdd: (title: string, roleId: number | null) => void
  onSave: (index: number, title: string) => void
  onClose: () => void
}

/** `source`: a preset, a custom benefit, or the row being edited. */
type Source = TierRole | 'custom' | 'existing'
type Step =
  { name: 'catalog' } | { name: 'title'; source: Source; title: string }

function initialStep(request: BenefitPickerRequest | null): Step {
  return request?.kind === 'edit'
    ? { name: 'title', source: 'existing', title: request.title }
    : { name: 'catalog' }
}

/**
 * The prototype's two-step benefit flow (`TiersView` @ 4de7f73): pick a preset
 * from `GET /tire/role` or a custom one (no `roleId`, BE-TIER-06), then
 * adjust its title. The presets carry no description (Q-44), so theirs has no
 * subtitle.
 * Mount with a `key` per request so each opening starts fresh.
 */
export function BenefitPickerDialog({
  request,
  roles,
  onAdd,
  onSave,
  onClose,
}: Props) {
  const t = useTranslations('tiers.picker')
  const tTiers = useTranslations('tiers')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const countId = useId()
  const inputId = useId()
  const [step, setStep] = useState<Step>(() => initialStep(request))
  const catalog = roles.data ?? []

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step.name !== 'title') return
    const title = step.title.trim()
    if (!title) return
    if (request?.kind === 'edit') onSave(request.index, title)
    else if (step.source === 'custom') onAdd(title, null)
    else if (step.source !== 'existing') onAdd(title, step.source.id)
  }

  const editing = step.name === 'title' && step.source === 'existing'
  const custom = step.name === 'title' && step.source === 'custom'
  const title =
    step.name === 'catalog'
      ? t('catalogTitle')
      : step.source === 'existing'
        ? t('editTitle')
        : step.source === 'custom'
          ? t('addCustomTitle')
          : t('addTitle', { title: roleTitle(step.source, locale) })
  const addClassName = 'h-auto shrink-0 px-3.5 py-1.5'

  return (
    <AppDialog
      open={request !== null}
      onClose={onClose}
      closeLabel={tCommon('close')}
      size="md"
      title={title}
      subtitle={
        editing ? t('editHint') : custom ? t('customDetail') : undefined
      }
      noBodyPadding={step.name === 'catalog'}
      bodyClassName={step.name === 'catalog' ? 'divide-y px-5' : undefined}
      onSubmit={step.name === 'title' ? confirm : undefined}
      noValidate
      footer={
        step.name === 'title' ? (
          <>
            {editing ? null : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep({ name: 'catalog' })}
              >
                {t('back')}
              </Button>
            )}
            <Button type="submit" size="sm" disabled={!step.title.trim()}>
              {editing ? t('confirmSave') : t('confirmAdd')}
            </Button>
          </>
        ) : undefined
      }
    >
      {step.name === 'title' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-3">
            <label
              htmlFor={inputId}
              className="block text-label font-semibold text-foreground"
            >
              {t('titleLabel')}
            </label>
            <span className="text-caption text-muted-foreground">
              {tTiers('builder.required')}
            </span>
          </div>
          <div className="sm:col-span-9">
            <Input
              id={inputId}
              autoFocus
              required
              maxLength={MAX_BENEFIT_TITLE}
              placeholder={t('titlePlaceholder')}
              value={step.title}
              aria-describedby={countId}
              onChange={(event) =>
                setStep({ ...step, title: event.target.value })
              }
            />
            <CharCount
              id={countId}
              count={step.title.length}
              max={MAX_BENEFIT_TITLE}
            />
          </div>
        </div>
      ) : roles.isPending ? (
        <p role="status" className="py-4 text-body-sm text-muted-foreground">
          {tCommon('loading')}
        </p>
      ) : roles.isError ? (
        <p role="alert" className="py-4 text-body-sm text-destructive">
          {tTiers('rolesError')}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void roles.refetch()}
          >
            {tCommon('retry')}
          </button>
        </p>
      ) : (
        <>
          {catalog.map((role) => {
            const name = roleTitle(role, locale)
            return (
              <div
                key={role.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <p className="min-w-0 text-label font-semibold text-foreground">
                  {name}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={addClassName}
                  aria-label={t('addTitle', { title: name })}
                  onClick={() =>
                    setStep({ name: 'title', source: role, title: name })
                  }
                >
                  {t('add')}
                </Button>
              </div>
            )
          })}
          {catalog.length === 0 ? (
            <p className="py-4 text-body-sm text-muted-foreground">
              {t('empty')}
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="text-label font-semibold text-foreground">
                {t('customTitle')}
              </p>
              <p className="mt-1 text-caption leading-5 text-muted-foreground">
                {t('customHint')}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={addClassName}
              aria-label={t('customTitle')}
              onClick={() =>
                setStep({ name: 'title', source: 'custom', title: '' })
              }
            >
              {t('add')}
            </Button>
          </div>
        </>
      )}
    </AppDialog>
  )
}

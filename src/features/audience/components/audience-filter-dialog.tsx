'use client'

import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { Money } from '@/components/common/money'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  NO_FILTERS,
  type FilterValues,
} from '@/features/audience/lib/audience-filters'
import type { AudienceStatus } from '@/features/audience/types/audience'

export type TierOption = { id: number; title: string; priceToman: number }

/** The design's status boxes that exist in the API (FQ-45 (c)). */
const STATUS_OPTIONS = [
  ['active', 'statusActive'],
  ['cancelled', 'statusCancelled'],
  ['follower', 'statusFollower'],
] as const satisfies readonly (readonly [AudienceStatus, string])[]

/**
 * «فیلترهای پیشرفته مخاطبان» (presentation `AudienceFilterModal.tsx` @
 * `cfc9734`), with only the controls `GET /subscription/audience` can answer:
 * audience type (`source`), status, tier (or none) and "joined this month".
 * The API takes one value per filter, so a group's boxes pick one value.
 * Not built: subscription source web/app, block status, membership
 * duration, LTV and pledge ranges, the last-3-months and this-year join
 * options (no parameter), refunded and gift statuses (features off).
 */
export function AudienceFilterDialog({
  open,
  onClose,
  values,
  onApply,
  tiers,
}: {
  open: boolean
  onClose: () => void
  values: FilterValues
  onApply: (values: FilterValues) => void
  tiers: readonly TierOption[]
}) {
  const tCommon = useTranslations('common')
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={tCommon('close')}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        {open ? (
          <FilterForm
            values={values}
            tiers={tiers}
            onClose={onClose}
            onApply={onApply}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

/** Mounted on open, so the draft starts from the applied filters. */
function FilterForm({
  values,
  tiers,
  onClose,
  onApply,
}: {
  values: FilterValues
  tiers: readonly TierOption[]
  onClose: () => void
  onApply: (values: FilterValues) => void
}) {
  const t = useTranslations('audience.filterDialog')
  const tCommon = useTranslations('common')
  const [draft, setDraft] = useState<FilterValues>(values)

  const paid = draft.source !== 'free'
  const free = draft.source !== 'paid'
  // Both boxes on is "everyone"; the last one on cannot be turned off.
  const setType = (type: 'paid' | 'free', checked: boolean) => {
    const otherOn = type === 'paid' ? free : paid
    if (!checked && !otherOn) return
    setDraft({
      ...draft,
      source: checked ? undefined : type === 'paid' ? 'free' : 'paid',
    })
  }

  return (
    <>
      <div className="flex items-start gap-2.5 border-b px-5 py-4 pe-12">
        <div
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted text-brand-600 dark:text-brand-400"
        >
          <SlidersHorizontal className="size-4" />
        </div>
        <div className="min-w-0">
          <DialogTitle className="text-body-lg font-bold">
            {t('title')}
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-label leading-5">
            {t('subtitle')}
          </DialogDescription>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-body-sm">
        <Section title={t('memberType')}>
          <div className="flex flex-wrap gap-4">
            <CheckField
              label={t('paid')}
              checked={paid}
              disabled={paid && !free}
              onChange={(checked) => setType('paid', checked)}
            />
            <CheckField
              label={t('free')}
              checked={free}
              disabled={free && !paid}
              onChange={(checked) => setType('free', checked)}
            />
          </div>
        </Section>

        <Section title={t('status')} divided>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3">
            <CheckField
              label={t('statusAll')}
              checked={draft.status === undefined}
              onChange={() => setDraft({ ...draft, status: undefined })}
            />
            {STATUS_OPTIONS.map(([status, label]) => (
              <CheckField
                key={status}
                label={t(label)}
                checked={draft.status === status}
                onChange={(checked) =>
                  setDraft({ ...draft, status: checked ? status : undefined })
                }
              />
            ))}
          </div>
        </Section>

        <Section title={t('tiers')} divided>
          <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
            <CheckField
              label={t('tiersAll')}
              checked={draft.tierId === undefined}
              onChange={() => setDraft({ ...draft, tierId: undefined })}
            />
            {tiers.map((tier) => (
              <CheckField
                key={tier.id}
                label={<TierLabel tier={tier} />}
                checked={draft.tierId === tier.id}
                onChange={(checked) =>
                  setDraft({ ...draft, tierId: checked ? tier.id : undefined })
                }
              />
            ))}
            <CheckField
              label={t('noTier')}
              checked={draft.tierId === 'none'}
              onChange={(checked) =>
                setDraft({ ...draft, tierId: checked ? 'none' : undefined })
              }
            />
          </div>
        </Section>

        <Section title={t('joined')} divided>
          <Select
            value={draft.newThisMonth ? 'this_month' : 'anytime'}
            onValueChange={(value) =>
              setDraft({ ...draft, newThisMonth: value === 'this_month' })
            }
          >
            <SelectTrigger aria-label={t('joined')} className="w-full sm:w-1/2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="anytime">{t('joinedAnytime')}</SelectItem>
              <SelectItem value="this_month">{t('joinedThisMonth')}</SelectItem>
            </SelectContent>
          </Select>
        </Section>
      </div>

      <DialogFooter className="flex-row items-center justify-between gap-2 border-t px-5 py-3.5 sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setDraft(NO_FILTERS)
            toast.info(t('resetDone'))
          }}
          className="text-muted-foreground"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          {t('reset')}
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onApply(draft)
              onClose()
              toast.success(t('applied'))
            }}
          >
            {t('apply')}
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}

/** A tier as the design lists it: its name and its price. */
export function TierLabel({ tier }: { tier: TierOption }) {
  return (
    <span>
      {tier.title} (<Money amountToman={tier.priceToman} />)
    </span>
  )
}

function Section({
  title,
  divided = false,
  children,
}: {
  title: string
  divided?: boolean
  children: ReactNode
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className={divided ? 'space-y-2.5 border-t pt-4' : 'space-y-2.5'}
    >
      <h3 className="text-body-sm font-bold text-foreground">{title}</h3>
      {children}
    </div>
  )
}

function CheckField({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: ReactNode
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <Label htmlFor={id} className="text-body-sm font-normal">
        {label}
      </Label>
    </div>
  )
}

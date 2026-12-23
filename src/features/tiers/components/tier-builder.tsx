'use client'

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react'
import Image from 'next/image'
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Coins,
  Edit3,
  ImageIcon,
  PauseCircle,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { useFormatMoney, useMoneyInWords } from '@/components/common/money'
import { GalleryIcon } from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useDebouncedValue } from '@/features/audience'
import {
  useCreateTierMutation,
  useTierPricingPreview,
  useUpdateTierMutation,
  useUploadTierCoverMutation,
} from '@/features/tiers/api/tier-hooks'
import { AliasRequiredNotice } from '@/features/tiers/components/alias-required-notice'
import {
  BenefitPickerDialog,
  type BenefitPickerRequest,
} from '@/features/tiers/components/benefit-picker-dialog'
import { CharCount } from '@/features/tiers/components/char-count'
import { TierPreviewCard } from '@/features/tiers/components/tier-preview-card'
import { MAX_TIER_COVER_BYTES } from '@/features/tiers/lib/cover-limits'
import {
  addBenefit,
  coverChange,
  coverForCreate,
  draftErrors,
  DEFAULT_YEARLY_DISCOUNT,
  YEARLY_DISCOUNT_SHORTCUTS,
  draftPrice,
  draftYearlyDiscount,
  moveBenefit,
  payloadFromDraft,
  priceChange,
  type TierDraft,
  type TierDraftError,
} from '@/features/tiers/lib/tier-draft'
import {
  MAX_BENEFIT_TITLE,
  MAX_TIER_DESCRIPTION,
  MAX_TIER_TITLE,
  MAX_TIER_WELCOME_NOTE,
  MIN_TIER_PRICE_TOMAN,
  TIER_COVER_TYPES,
  TIER_PRICE_SHORTCUTS,
} from '@/features/tiers/schemas/tier'
import type { TierDetail, TierRole } from '@/features/tiers/types/tier'
import type { ApiError } from '@/lib/api/errors'
import { digitsOnly } from '@/lib/digits'
import { uploadProblem, type UploadProblem } from '@/lib/api/upload-problem'
import { cn } from '@/lib/utils'

type RolesState = {
  data: TierRole[] | undefined
  isPending: boolean
  isError: boolean
  refetch: () => unknown
}

type Props = {
  viewerId: number
  /** The saved tier being edited; `null` creates one. */
  saved: TierDetail | null
  initialDraft: TierDraft
  roles: RolesState
  onClose: () => void
  onDelete: (tier: TierDetail) => void
  /** Puts an archived tier back on sale (BE-TIER-09). */
  onReopen: (tier: TierDetail) => void
  reopening: boolean
}

/** The cover's line; `noPage` and `sessionExpired` are not lines (below). */
type CoverProblem = Exclude<UploadProblem, 'noPage' | 'sessionExpired'> | null

const NO_PAGE = 'USER_ALIAS_REQUIRED'
const PRICE_BELOW_MINIMUM = 'TIER_PRICE_BELOW_MINIMUM'
/** `tier.price_toman` is numeric(12,0). */
const PRICE_DIGITS = 12

const COVER_PROBLEM_KEY = {
  type: 'coverTypeError',
  unavailable: 'coverUnavailable',
  storage: 'coverStorageError',
  requestRefused: 'coverRequestRefused',
  accountRefused: 'coverAccountRefused',
  failed: 'coverError',
} as const

/**
 * The full-page tier builder (presentation `TiersView` @ 4de7f73): the form,
 * and beside it a sticky card preview drawn from the unsaved draft (TB-03).
 * Monthly price only (FQ-11); welcome note, Telegram/Discord, the highlighted
 * badge and the earnings estimate are not ported (FQ-12).
 */
export function TierBuilder({
  viewerId,
  saved,
  initialDraft,
  roles,
  onClose,
  onDelete,
  onReopen,
  reopening,
}: Props) {
  const t = useTranslations('tiers.builder')
  const tPreview = useTranslations('tiers.preview')
  const tCommon = useTranslations('common')
  const format = useFormatter()
  const formatMoney = useFormatMoney()
  const moneyInWords = useMoneyInWords()
  const ids = useId()
  const coverInput = useRef<HTMLInputElement | null>(null)
  const benefitKey = useRef(0)

  const [draft, setDraftState] = useState<TierDraft>(initialDraft)
  const [showErrors, setShowErrors] = useState(false)
  const [picker, setPicker] = useState<BenefitPickerRequest | null>(null)
  // Remounts the picker so each opening starts at its first step.
  const [pickerKey, setPickerKey] = useState(0)
  const [previewInterval, setPreviewInterval] = useState<'monthly' | 'yearly'>(
    'monthly'
  )
  const [coverProblem, setCoverProblem] = useState<CoverProblem>(null)
  const [noPage, setNoPage] = useState(false)
  // 400 TIER_PRICE_BELOW_MINIMUM, shown on the price until it is edited.
  const [serverPriceMinimum, setServerPriceMinimum] = useState(false)

  const create = useCreateTierMutation(viewerId)
  const update = useUpdateTierMutation(viewerId)
  const upload = useUploadTierCoverMutation(viewerId)
  const save = saved ? update : create
  const pending = save.isPending

  const errors = draftErrors(draft, saved?.priceToman)
  const visibleErrors = showErrors ? errors : []
  const has = (error: TierDraftError) =>
    visibleErrors.includes(error) ||
    (error === 'priceMinimum' && serverPriceMinimum)
  const price = draftPrice(draft.price)
  const belowMinimum =
    price !== null &&
    price < MIN_TIER_PRICE_TOMAN &&
    price !== saved?.priceToman
  const coverUrl = draft.coverUrl
  const archived = saved?.archived === true
  const minimum = formatMoney(MIN_TIER_PRICE_TOMAN)
  const priceWords = price === null ? '' : moneyInWords(price)
  // The server's figures for what is typed (`GET /tire/pricing-preview`), so the
  // yearly total and the card's discounted month show while the owner types
  // and no amount is computed here. Off until the price and the percent are valid.
  const yearlyDiscount = draft.yearlyEnabled
    ? draftYearlyDiscount(draft.yearlyDiscount)
    : null
  const typedPrice = useDebouncedValue(
    yearlyDiscount === null ? null : price,
    350
  )
  const typedDiscount = useDebouncedValue(yearlyDiscount, 350)
  const pricing = useTierPricingPreview(viewerId, typedPrice, typedDiscount)
  const yearly =
    yearlyDiscount !== null &&
    price !== null &&
    pricing.data &&
    pricing.data.price === price &&
    pricing.data.yearlyDiscountPercent === yearlyDiscount
      ? pricing.data
      : null
  // One box above the bottom buttons, as the design has it: the first reason
  // the draft cannot be saved, or the server's price refusal.
  const firstError = visibleErrors[0] ?? (serverPriceMinimum && 'priceMinimum')
  const formError =
    firstError === 'title'
      ? t('errors.title')
      : firstError === 'price' || firstError === 'priceMinimum'
        ? t('errors.priceMinimum', { amount: minimum })
        : firstError === 'yearlyDiscount'
          ? t('errors.yearlyDiscount')
          : firstError === 'description'
            ? t('errors.description', { max: MAX_TIER_DESCRIPTION })
            : firstError === 'benefits'
              ? t('errors.benefits', { max: MAX_BENEFIT_TITLE })
              : null
  // Display only: the limit in megabytes (1 MB = 1024 × 1024 bytes).
  const maxCoverSize = format.number(MAX_TIER_COVER_BYTES / (1024 * 1024), {
    style: 'unit',
    unit: 'megabyte',
    maximumFractionDigits: 0,
  })

  function setDraft(patch: Partial<TierDraft>) {
    setDraftState((current) => ({ ...current, ...patch }))
  }

  function changePrice(value: string) {
    setServerPriceMinimum(false)
    setDraft({ price: value })
  }

  function failed(error: ApiError) {
    if (error.code === NO_PAGE) setNoPage(true)
    else if (error.code === PRICE_BELOW_MINIMUM) setServerPriceMinimum(true)
    else if (error.status === 401) toast.error(t('sessionExpired'))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || upload.isPending) return
    const payload = payloadFromDraft(draft, saved?.priceToman)
    if (!payload) {
      setShowErrors(true)
      return
    }
    setNoPage(false)
    const done = () => {
      toast.success(
        saved
          ? t('savedToast', { title: payload.title })
          : t('createdToast', { title: payload.title })
      )
      onClose()
    }
    if (saved) {
      const { price: nextPrice, ...rest } = payload
      update.mutate(
        {
          id: saved.id,
          ...rest,
          ...priceChange(nextPrice, saved),
          ...coverChange(draft, saved),
        },
        { onSuccess: done, onError: failed }
      )
    } else {
      create.mutate(
        { ...payload, ...coverForCreate(draft) },
        { onSuccess: done, onError: failed }
      )
    }
  }

  function chooseCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!TIER_COVER_TYPES.some((type) => type === file.type)) {
      setCoverProblem('type')
      return
    }
    if (file.size > MAX_TIER_COVER_BYTES) {
      setCoverProblem('size')
      return
    }
    setCoverProblem(null)
    upload.mutate(file, {
      onSuccess: (cover) =>
        setDraft({ coverId: cover.id, coverUrl: cover.url }),
      onError: (error) => {
        // FE-TIER-04: a 401 is a toast, not a line, and the alias case has
        // its own notice; the rest is the shared upload table.
        const problem = uploadProblem(error)
        if (problem === 'noPage') setNoPage(true)
        else if (problem === 'sessionExpired') toast.error(t('sessionExpired'))
        else setCoverProblem(problem)
      },
    })
  }

  const saveLabel = pending
    ? t('saving')
    : saved
      ? t('saveChanges')
      : t('publish')
  // The design words the bottom button differently when creating.
  const bottomSaveLabel = !pending && !saved ? t('create') : saveLabel
  const formId = `${ids}-form`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={pending}
            className="gap-1.5 px-3 text-ink-700 hover:text-ink-900 dark:text-ink-200 dark:hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
            <span>{t('back')}</span>
          </Button>
          <span aria-hidden className="h-5 w-px bg-border" />
          <h1
            dir="auto"
            className="min-w-0 text-title-sm font-bold break-words sm:text-title-md"
          >
            {saved ? t('editTitle', { title: saved.title }) : t('createTitle')}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={pending}
          >
            {tCommon('cancel')}
          </Button>
          <Button type="submit" form={formId} disabled={pending}>
            <Check aria-hidden strokeWidth={2.5} />
            {saveLabel}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <form
          id={formId}
          onSubmit={submit}
          noValidate
          aria-busy={pending}
          className="space-y-6 lg:col-span-7"
        >
          <fieldset disabled={pending} className="min-w-0 space-y-6">
            {saved && archived ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300/60 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <PauseCircle
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400"
                  />
                  <div>
                    <p className="text-label font-bold text-foreground">
                      {t('archivedTitle')}
                    </p>
                    <p className="mt-1 text-caption leading-5 text-muted-foreground">
                      {t.rich('archivedBody', {
                        count: format.number(saved.seatsTaken),
                        members: (chunks) => (
                          <span className="numeric font-semibold">
                            {chunks}
                          </span>
                        ),
                      })}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={reopening}
                  className="shrink-0 gap-1.5 bg-card"
                  onClick={() => onReopen(saved)}
                >
                  <RotateCcw aria-hidden className="size-3.5" />
                  {t('reopen')}
                </Button>
              </div>
            ) : null}
            <Card className="gap-0 p-6 sm:p-7">
              <div className="mb-5 border-b pb-4">
                <SectionHeading
                  title={t('detailsTitle')}
                  hint={t('detailsHint')}
                />
              </div>
              <div className="space-y-6">
                <Field
                  id={`${ids}-name`}
                  label={t('name')}
                  required={t('required')}
                  aside={t('nameHint')}
                >
                  <Input
                    id={`${ids}-name`}
                    value={draft.title}
                    maxLength={MAX_TIER_TITLE}
                    placeholder={t('namePlaceholder')}
                    aria-invalid={has('title')}
                    aria-describedby={`${ids}-name-count`}
                    onChange={(event) =>
                      setDraft({ title: event.target.value })
                    }
                  />
                  <CharCount
                    id={`${ids}-name-count`}
                    count={draft.title.length}
                    max={MAX_TIER_TITLE}
                  />
                </Field>

                <div className="border-t pt-6">
                  <Field
                    id={`${ids}-description`}
                    label={t('description')}
                    optional={t('optional')}
                    hint={t('descriptionHint')}
                    aside={t('charCount', {
                      count: format.number(draft.description.length),
                      max: format.number(MAX_TIER_DESCRIPTION),
                    })}
                  >
                    <Textarea
                      id={`${ids}-description`}
                      rows={4}
                      maxLength={MAX_TIER_DESCRIPTION}
                      value={draft.description}
                      placeholder={t('descriptionPlaceholder')}
                      className="min-h-24 resize-none text-label leading-6"
                      onChange={(event) =>
                        setDraft({ description: event.target.value })
                      }
                    />
                  </Field>
                </div>

                <div className="border-t pt-6">
                  <h3 className="mb-3 text-label font-semibold text-foreground">
                    {t('cover')}{' '}
                    <span className="font-normal text-muted-foreground">
                      {t('optional')}
                    </span>
                  </h3>
                  <input
                    ref={coverInput}
                    type="file"
                    accept={TIER_COVER_TYPES.join(',')}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden
                    onChange={chooseCover}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="inverse"
                      size="sm"
                      disabled={upload.isPending}
                      onClick={() => coverInput.current?.click()}
                    >
                      <GalleryIcon className="size-4" />
                      {upload.isPending
                        ? t('coverUploading')
                        : draft.coverId
                          ? t('coverChange')
                          : t('coverUpload')}
                    </Button>
                    {draft.coverId ? (
                      <div className="flex items-center gap-2.5">
                        {coverUrl ? (
                          <Image
                            src={coverUrl}
                            alt={t('coverPreviewAlt')}
                            width={64}
                            height={40}
                            unoptimized
                            className="h-10 w-16 rounded-md border object-cover"
                          />
                        ) : (
                          // A cover the server could not give a URL for.
                          <span
                            role="img"
                            aria-label={t('coverPreviewAlt')}
                            className="flex h-10 w-16 items-center justify-center rounded-md border bg-muted text-muted-foreground"
                          >
                            <ImageIcon aria-hidden className="size-4" />
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={upload.isPending}
                          className="text-destructive hover:text-destructive"
                          onClick={() =>
                            setDraft({ coverId: null, coverUrl: null })
                          }
                        >
                          {t('coverRemove')}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  {coverProblem ? (
                    <p
                      role="alert"
                      className="mt-2 text-caption text-destructive"
                    >
                      {coverProblem === 'size'
                        ? t('coverTooLarge', { size: maxCoverSize })
                        : t(COVER_PROBLEM_KEY[coverProblem])}
                    </p>
                  ) : null}
                </div>
              </div>
            </Card>

            <Card className="gap-0 overflow-hidden border-ink-900/15 bg-linear-to-b from-ink-50/50 to-card p-0 dark:border-white/15 dark:from-white/[0.03]">
              <div className="flex items-center gap-3 border-b bg-card/80 px-6 py-4 sm:px-7">
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-md border border-brand-600/20 bg-brand-50 text-brand-700 dark:border-brand-400/25 dark:bg-brand-500/15 dark:text-brand-300"
                >
                  <Coins className="size-4" strokeWidth={2} />
                </span>
                <SectionHeading
                  title={t('pricingTitle')}
                  hint={t('pricingHint')}
                />
              </div>
              <div className="p-6 sm:p-7">
                <Field
                  id={`${ids}-price`}
                  label={t('price')}
                  required={t('required')}
                  aside={t('priceMinimumHint', { amount: minimum })}
                >
                  <InputGroup
                    className={cn(
                      belowMinimum &&
                        'border-amber-500 has-[[data-slot=input-group-control]:focus-visible]:border-amber-600 has-[[data-slot=input-group-control]:focus-visible]:ring-amber-600'
                    )}
                  >
                    {/* Grouped as typed; the draft keeps the digits only. */}
                    <InputGroupInput
                      id={`${ids}-price`}
                      value={price === null ? '' : format.number(price)}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder={format.number(MIN_TIER_PRICE_TOMAN)}
                      aria-invalid={has('price') || has('priceMinimum')}
                      className="numeric-price font-bold rtl:text-end"
                      onChange={(event) =>
                        changePrice(
                          digitsOnly(event.target.value, PRICE_DIGITS)
                        )
                      }
                    />
                  </InputGroup>
                </Field>
                {priceWords ? (
                  <p className="mt-1.5 text-caption font-medium text-brand-700 dark:text-brand-300">
                    {priceWords}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="me-1 text-caption text-muted-foreground">
                    {t('priceShortcuts')}
                  </span>
                  {TIER_PRICE_SHORTCUTS.map((amount) => {
                    const selected = price === amount
                    return (
                      <button
                        key={amount}
                        type="button"
                        aria-pressed={selected}
                        aria-label={formatMoney(amount)}
                        onClick={() => changePrice(String(amount))}
                        className={cn(
                          'btn-tactile rounded-sm border px-2.5 py-1 text-caption font-semibold',
                          selected
                            ? 'border-inverse bg-inverse text-inverse-foreground'
                            : 'border-input bg-card text-foreground hover:bg-accent'
                        )}
                      >
                        {format.number(amount, { notation: 'compact' })}
                      </button>
                    )
                  })}
                </div>
                {belowMinimum ? (
                  <p className="mt-2 flex items-center gap-1.5 text-caption font-medium text-amber-600 dark:text-amber-400">
                    <AlertCircle aria-hidden className="size-3.5 shrink-0" />
                    {t('priceBelowMinimum', { amount: minimum })}
                  </p>
                ) : null}
                <div className="mt-5 rounded-md border bg-card p-4 shadow-2xs">
                  <SwitchRow
                    id={`${ids}-yearly`}
                    title={`${t('yearly')} ${t('optional')}`}
                    hint={t('yearlyHint')}
                    checked={draft.yearlyEnabled}
                    onCheckedChange={(yearlyEnabled) =>
                      setDraft({
                        yearlyEnabled,
                        yearlyDiscount:
                          yearlyEnabled && draft.yearlyDiscount === ''
                            ? String(DEFAULT_YEARLY_DISCOUNT)
                            : draft.yearlyDiscount,
                      })
                    }
                  />
                  {draft.yearlyEnabled ? (
                    <div className="mt-4 space-y-4 border-t pt-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label
                              htmlFor={`${ids}-yearly-discount`}
                              className="text-label font-semibold text-foreground"
                            >
                              {t('yearlyDiscount')}
                            </label>
                            <span className="text-caption text-muted-foreground">
                              {t('yearlyRange')}
                            </span>
                          </div>
                          <Input
                            id={`${ids}-yearly-discount`}
                            value={draft.yearlyDiscount}
                            inputMode="numeric"
                            autoComplete="off"
                            aria-invalid={has('yearlyDiscount')}
                            className="numeric-price font-bold rtl:text-end"
                            onChange={(event) =>
                              setDraft({
                                yearlyDiscount: digitsOnly(
                                  event.target.value,
                                  2
                                ),
                              })
                            }
                          />
                        </div>
                        <div>
                          <p className="mb-1.5 text-label font-semibold text-foreground">
                            {t('yearlyTotal')}
                          </p>
                          <p
                            aria-live="polite"
                            className="numeric-price rounded-md border bg-muted/60 px-3 py-2 text-body font-bold text-foreground"
                          >
                            {yearly?.yearlyPrice != null
                              ? formatMoney(yearly.yearlyPrice)
                              : format.number(0)}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="me-1 text-caption text-muted-foreground">
                          {t('yearlyPresets')}
                        </span>
                        {YEARLY_DISCOUNT_SHORTCUTS.map((percent) => (
                          <button
                            key={percent}
                            type="button"
                            aria-pressed={
                              draftYearlyDiscount(draft.yearlyDiscount) ===
                              percent
                            }
                            onClick={() =>
                              setDraft({ yearlyDiscount: String(percent) })
                            }
                            className={cn(
                              'btn-tactile rounded-sm border px-2.5 py-1 text-caption font-semibold',
                              draftYearlyDiscount(draft.yearlyDiscount) ===
                                percent
                                ? 'border-inverse bg-inverse text-inverse-foreground'
                                : 'border-input bg-card text-foreground hover:bg-accent'
                            )}
                          >
                            {format.number(percent / 100, { style: 'percent' })}
                          </button>
                        ))}
                      </div>
                      {has('yearlyDiscount') ? (
                        <p className="flex items-center gap-1.5 text-caption font-medium text-amber-600 dark:text-amber-400">
                          <AlertCircle
                            aria-hidden
                            className="size-3.5 shrink-0"
                          />
                          {t('errors.yearlyDiscount')}
                        </p>
                      ) : null}
                      {yearly?.yearlyMonthlyPrice != null && price !== null ? (
                        <div className="rounded-md border bg-muted/50 px-3.5 py-2.5">
                          <p className="text-caption text-muted-foreground">
                            {t('yearlyMonthlyCard')}
                          </p>
                          <p className="numeric-price mt-1 flex flex-wrap items-baseline gap-1.5">
                            <span className="text-caption font-medium text-muted-foreground line-through">
                              {formatMoney(price)}
                            </span>
                            <span className="text-body font-bold text-foreground">
                              {formatMoney(yearly.yearlyMonthlyPrice)}
                            </span>
                            <span className="text-caption text-muted-foreground">
                              {t('perMonth')}
                            </span>
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>

            <Card className="gap-0 p-6 sm:p-7">
              <SectionHeading
                title={t('benefits')}
                optional={t('optional')}
                hint={t('benefitsHint')}
              />
              {draft.benefits.length > 0 ? (
                <ul className="mt-4 divide-y border-y">
                  {draft.benefits.map((benefit, index) => (
                    <li
                      key={benefit.key}
                      className="flex items-center justify-between gap-3 py-3 text-label font-medium"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className="flex size-5 shrink-0 items-center justify-center rounded-sm bg-secondary text-secondary-foreground"
                        >
                          <Check className="size-3" strokeWidth={2.8} />
                        </span>
                        <span dir="auto" className="truncate text-foreground">
                          {benefit.title}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7 text-muted-foreground"
                          disabled={index === 0}
                          aria-label={t('moveBenefitUp', {
                            title: benefit.title,
                          })}
                          onClick={() =>
                            setDraft({
                              benefits: moveBenefit(draft.benefits, index, -1),
                            })
                          }
                        >
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7 text-muted-foreground"
                          disabled={index === draft.benefits.length - 1}
                          aria-label={t('moveBenefitDown', {
                            title: benefit.title,
                          })}
                          onClick={() =>
                            setDraft({
                              benefits: moveBenefit(draft.benefits, index, 1),
                            })
                          }
                        >
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7 text-muted-foreground"
                          aria-label={t('editBenefit', {
                            title: benefit.title,
                          })}
                          onClick={() => {
                            setPickerKey((key) => key + 1)
                            setPicker({
                              kind: 'edit',
                              index,
                              title: benefit.title,
                            })
                          }}
                        >
                          <Edit3 aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label={t('removeBenefit', {
                            title: benefit.title,
                          })}
                          onClick={() =>
                            setDraft({
                              benefits: draft.benefits.filter(
                                (_, i) => i !== index
                              ),
                            })
                          }
                        >
                          <X aria-hidden />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-auto px-4 py-2.5"
                  onClick={() => {
                    setPickerKey((key) => key + 1)
                    setPicker({ kind: 'add' })
                  }}
                >
                  <Plus aria-hidden />
                  {t('addBenefit')}
                </Button>
              </div>
            </Card>

            <Card className="gap-0 p-6 sm:p-7">
              <div className="mb-3.5">
                <h2 className="text-subtitle font-semibold text-foreground">
                  {t('welcomeNote')}{' '}
                  <span className="text-label font-normal text-muted-foreground">
                    {t('optional')}
                  </span>
                </h2>
                <p className="mt-1 text-label leading-5 text-muted-foreground">
                  {t('welcomeNoteHint')}
                </p>
              </div>
              <Textarea
                id={`${ids}-welcome`}
                rows={3}
                maxLength={MAX_TIER_WELCOME_NOTE}
                value={draft.welcomeNote}
                placeholder={t('welcomeNotePlaceholder')}
                aria-label={t('welcomeNote')}
                className="resize-none text-label leading-6"
                onChange={(event) =>
                  setDraft({ welcomeNote: event.target.value })
                }
              />
            </Card>

            <Card className="gap-0 p-6 sm:p-7">
              <h2 className="mb-2 text-subtitle font-semibold text-foreground">
                {t('advanced')}
              </h2>
              <div className="divide-y">
                <div className="py-2">
                  <SwitchRow
                    id={`${ids}-highlighted`}
                    title={t('highlighted')}
                    hint={t('highlightedHint')}
                    checked={draft.highlighted}
                    onCheckedChange={(highlighted) => setDraft({ highlighted })}
                  />
                </div>
              </div>
            </Card>
          </fieldset>

          {formError ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-label font-semibold text-destructive"
            >
              {formError}
            </p>
          ) : null}
          {noPage ? <AliasRequiredNotice /> : null}
          {save.isError &&
          !noPage &&
          save.error.status !== 401 &&
          save.error.code !== PRICE_BELOW_MINIMUM ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-label font-semibold text-destructive"
            >
              {t('saveError')}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {/* An archived tier cannot be deleted again (404): reopen only. */}
            {saved && !archived ? (
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onDelete(saved)}
              >
                <Trash2 aria-hidden />
                {t('deleteTier')}
              </Button>
            ) : saved ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending || reopening}
                className="gap-1.5"
                onClick={() => onReopen(saved)}
              >
                <RotateCcw aria-hidden className="size-3.5" />
                {t('reopen')}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={pending}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={pending} className="px-6">
                <Check aria-hidden strokeWidth={2.5} />
                {bottomSaveLabel}
              </Button>
            </div>
          </div>
        </form>

        <aside
          aria-label={tPreview('title')}
          className="lg:sticky lg:top-20 lg:col-span-5"
        >
          <div className="rounded-md border bg-muted/70 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2 border-b pb-3">
              <span className="text-label font-semibold text-foreground">
                {tPreview('title')}
              </span>
              <span className="rounded-sm border bg-card px-2 py-0.5 text-caption font-medium text-muted-foreground">
                {tPreview('badge')}
              </span>
              {yearly ? (
                <div
                  role="group"
                  aria-label={tPreview('interval')}
                  className="ms-auto flex shrink-0 items-center rounded-sm bg-muted p-0.5"
                >
                  {(['monthly', 'yearly'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={previewInterval === value}
                      onClick={() => setPreviewInterval(value)}
                      className={cn(
                        'rounded-xs px-2.5 py-1 text-caption font-semibold transition-colors',
                        previewInterval === value
                          ? 'bg-card text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {tPreview(value)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <TierPreviewCard
              title={draft.title}
              priceToman={price}
              description={draft.description}
              coverUrl={coverUrl}
              highlighted={draft.highlighted}
              yearly={
                yearly &&
                yearly.yearlyMonthlyPrice !== null &&
                yearly.yearlyPrice !== null
                  ? {
                      discountPercent: yearly.yearlyDiscountPercent ?? 0,
                      monthlyPrice: yearly.yearlyMonthlyPrice,
                      yearlyPrice: yearly.yearlyPrice,
                    }
                  : null
              }
              interval={yearly ? previewInterval : 'monthly'}
              benefits={draft.benefits.map((benefit) => benefit.title)}
            />
            <p className="mt-3.5 text-center text-caption text-muted-foreground">
              {tPreview('footer')}
            </p>
          </div>
        </aside>
      </div>

      <BenefitPickerDialog
        key={pickerKey}
        request={picker}
        roles={roles}
        onAdd={(title, roleId) => {
          setDraft({
            benefits: addBenefit(draft.benefits, {
              key: `new-${benefitKey.current++}`,
              title,
              roleId,
            }),
          })
          setPicker(null)
        }}
        onSave={(index, title) => {
          setDraft({
            benefits: draft.benefits.map((benefit, i) =>
              i === index ? { ...benefit, title } : benefit
            ),
          })
          setPicker(null)
        }}
        onClose={() => setPicker(null)}
      />
    </div>
  )
}

function SectionHeading({
  title,
  hint,
  optional,
}: {
  title: string
  hint: string
  optional?: string
}) {
  return (
    <div>
      <h2 className="text-subtitle font-semibold text-foreground">
        {title}
        {optional ? (
          <span className="ms-1 text-label font-normal text-muted-foreground">
            {optional}
          </span>
        ) : null}
      </h2>
      <p className="mt-1 text-label leading-5 text-muted-foreground">{hint}</p>
    </div>
  )
}

function Field({
  id,
  label,
  required,
  optional,
  aside,
  hint,
  children,
}: {
  id: string
  label: string
  /** Screen-reader word for the visual asterisk. */
  required?: string
  optional?: string
  aside?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-label font-semibold text-foreground"
        >
          {label}
          {required ? (
            <>
              {' '}
              <span aria-hidden className="text-destructive">
                *
              </span>
              <span className="sr-only">{required}</span>
            </>
          ) : null}
          {optional ? (
            <span className="ms-1 font-normal text-muted-foreground">
              {optional}
            </span>
          ) : null}
        </label>
        {aside ? (
          <span className="text-caption text-muted-foreground">{aside}</span>
        ) : null}
      </div>
      {hint ? (
        <p className="mb-3 text-label leading-5 text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {children}
    </div>
  )
}

function SwitchRow({
  id,
  title,
  hint,
  checked,
  onCheckedChange,
}: {
  id: string
  title: string
  hint: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label
          htmlFor={id}
          className="text-label font-semibold text-foreground"
        >
          {title}
        </label>
        <p
          id={`${id}-hint`}
          className="mt-1 text-caption leading-5 text-muted-foreground"
        >
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        aria-describedby={`${id}-hint`}
        onCheckedChange={onCheckedChange}
      />
    </div>
  )
}

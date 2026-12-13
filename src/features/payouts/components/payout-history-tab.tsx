'use client'

import { RotateCcw, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { SearchIcon } from '@/components/icons/app-icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PayoutHistoryEmpty,
  PayoutHistoryTable,
} from '@/features/payouts/components/payout-history-table'
import {
  filterPayouts,
  type PayoutStatusFilter,
} from '@/features/payouts/lib/filter-payouts'
import type { Payout } from '@/features/payouts/types/payouts'
import { isOneOf } from '@/lib/utils'

/**
 * The design's four statuses in its order (`PayoutsView.tsx:1197-1203`), then
 * `on_hold`, which the back-end has and the design does not (FQ-44 (c)).
 */
const FILTERS = [
  'all',
  'paid',
  'approved',
  'requested',
  'rejected',
  'on_hold',
] as const satisfies readonly PayoutStatusFilter[]

/**
 * The payout history tab (presentation `SupporterPaymentsView.tsx:897-981` @
 * `4de7f73`). No row selection, so no selection bar (FQ-59).
 */
export function PayoutHistoryTab({ payouts }: { payouts: readonly Payout[] }) {
  const t = useTranslations('payouts.history')
  const tStatus = useTranslations('payouts.status')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<PayoutStatusFilter>('all')

  const filtered = filterPayouts(payouts, search, status)
  const filtering = search !== '' || status !== 'all'
  const clear = () => {
    setSearch('')
    setStatus('all')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <SearchIcon className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-ink-400" />
          <Input
            type="text"
            inputSize="sm"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={t('searchPlaceholder')}
            placeholder={t('searchPlaceholder')}
            className="ps-9.5 pe-9"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t('clearSearch')}
              className="absolute inset-y-0 end-3 my-auto flex size-5 cursor-pointer items-center justify-center rounded-sm text-ink-400 hover:bg-accent hover:text-ink-700"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={status}
            onValueChange={(value) => {
              if (isOneOf(FILTERS, value)) setStatus(value)
            }}
          >
            <SelectTrigger aria-label={t('statusFilter')} className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === 'all' ? t('statusAll') : tStatus(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {filtering ? (
            <button
              type="button"
              onClick={clear}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-2 text-label font-medium text-link hover:bg-brand-50 dark:hover:bg-brand-500/10"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {t('clear')}
            </button>
          ) : null}
        </div>
      </div>

      <PayoutHistoryTable
        rows={filtered}
        empty={
          payouts.length === 0 ? (
            <PayoutHistoryEmpty
              title={t('emptyTitle')}
              description={t('emptyBody')}
            />
          ) : (
            <PayoutHistoryEmpty
              title={t('noMatchTitle')}
              description={t('noMatchBody')}
              action={
                filtering ? (
                  <Button variant="outline" size="sm" onClick={clear}>
                    {t('clearFilters')}
                  </Button>
                ) : null
              }
            />
          )
        }
      />
    </div>
  )
}

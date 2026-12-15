'use client'

import { RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PaymentsTable,
  type PaymentRow,
} from '@/features/memberships/components/payments-table'
import { SearchField } from '@/features/memberships/components/search-field'
import { matchesPaymentSearch } from '@/features/memberships/lib/filter-memberships'
import {
  PAYMENT_KINDS,
  PAYMENT_STATUSES,
} from '@/features/memberships/types/memberships'
import { isOneOf } from '@/lib/utils'

/**
 * The filter values that exist in the data. The design also offers yearly, tip
 * and single-post types: yearly billing has no basis in the schema
 * (FQ-11/FQ-40), tips and single-post purchase are deferred (FQ-13/FQ-31). A
 * membership payment's type is its `kind`.
 */
const TYPE_FILTERS = ['all', ...PAYMENT_KINDS] as const
const STATUS_FILTERS = ['all', ...PAYMENT_STATUSES] as const
type TypeFilter = (typeof TYPE_FILTERS)[number]
type StatusFilter = (typeof STATUS_FILTERS)[number]

/**
 * The payment history tab (presentation `SupporterPaymentsView.tsx:984-1085`
 * @ `4de7f73`): search, type and status, then the table. Not ported: the bulk
 * selection bar, which only feeds the CSV export (FQ-59).
 */
export function PaymentHistoryTab({ rows }: { rows: readonly PaymentRow[] }) {
  const t = useTranslations('memberships')
  const tKinds = useTranslations('payouts.kinds')
  const [search, setSearch] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')

  const filtering = search !== '' || type !== 'all' || status !== 'all'
  const clear = () => {
    setSearch('')
    setType('all')
    setStatus('all')
  }
  // The search reads what each row shows.
  const filtered = rows.filter(
    (row) =>
      (type === 'all' || row.kind === type) &&
      (status === 'all' || row.status === status) &&
      matchesPaymentSearch(search, [
        row.pageName ?? t('history.unknownPage'),
        row.trackingCode,
        row.date,
        tKinds(row.kind),
      ])
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('search.history')}
          className="max-w-md flex-1"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={type}
            onValueChange={(value) => {
              if (isOneOf(TYPE_FILTERS, value)) setType(value)
            }}
          >
            <SelectTrigger
              aria-label={t('history.typeFilter')}
              className="w-40"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('history.typeAll')}</SelectItem>
              {PAYMENT_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {tKinds(kind)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={status}
            onValueChange={(value) => {
              if (isOneOf(STATUS_FILTERS, value)) setStatus(value)
            }}
          >
            <SelectTrigger
              aria-label={t('history.statusFilter')}
              className="w-36"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('history.statusAll')}</SelectItem>
              {PAYMENT_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`history.${value}`)}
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
              {t('history.clear')}
            </button>
          ) : null}
        </div>
      </div>

      <PaymentsTable
        rows={filtered}
        emptyLine={
          rows.length === 0
            ? t('history.emptyTitle')
            : t('history.noMatchTitle')
        }
      />
    </div>
  )
}

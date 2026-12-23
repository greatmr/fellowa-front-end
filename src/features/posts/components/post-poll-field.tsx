'use client'

import { useId } from 'react'
import { Plus, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  MAX_POLL_OPTIONS,
  MIN_POLL_OPTIONS,
  POLL_DURATIONS,
  type DraftPoll,
} from '@/features/posts/lib/post-draft'
import { MAX_POLL_OPTION } from '@/features/posts/schemas/post'

type Props = {
  poll: DraftPoll
  onChange: (poll: DraftPoll) => void
  /** The composer's "at least two options" check, on publish. */
  showRequired: boolean
}

/**
 * The poll block (`ComposerView.tsx:1581-1664` @ a20b536): the validity
 * duration, then the numbered options with their «n از ۶ گزینه» count, a
 * remove button once there are more than two, and the add button until six.
 * Options, the single/multiple choice and the closing time go to `POST/PUT
 * /content/poll`; the API sets no count, so the design's two to six are what
 * the panel allows ([PROP]). Not ported: the poll question, which the API has
 * no field for (FQ-64). Voting is the reader's (FE-CONT-01).
 */
export function PostPollField({ poll, onChange, showRequired }: Props) {
  const t = useTranslations('posts.composer.poll')
  const format = useFormatter()
  const ids = useId()

  function setOption(index: number, value: string) {
    onChange({
      ...poll,
      options: poll.options.map((option, at) =>
        at === index ? value : option
      ),
    })
  }

  function removeOption(index: number) {
    onChange({
      ...poll,
      options: poll.options.filter((_, at) => at !== index),
    })
  }

  return (
    <div className="grid gap-4 rounded-md border bg-muted/40 p-4">
      <div className="grid gap-1.5 sm:max-w-44">
        <label
          htmlFor={`${ids}-duration`}
          className="text-label font-semibold text-foreground"
        >
          {t('durationLabel')}
        </label>
        <Select
          value={poll.closesInDays === null ? '' : String(poll.closesInDays)}
          onValueChange={(value) =>
            onChange({ ...poll, closesInDays: Number(value) })
          }
        >
          <SelectTrigger
            id={`${ids}-duration`}
            size="sm"
            className="w-full bg-background"
          >
            {poll.closesInDays === null && poll.closesAt ? (
              <span className="truncate">
                {t('closesAt', {
                  date: format.dateTime(new Date(poll.closesAt), {
                    dateStyle: 'medium',
                  }),
                })}
              </span>
            ) : (
              <SelectValue />
            )}
          </SelectTrigger>
          <SelectContent>
            {POLL_DURATIONS.map((days) => (
              <SelectItem key={days} value={String(days)}>
                {t('days', { days })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <span className="text-label font-semibold text-foreground">
            {t('optionsTitle')}
          </span>
          <span className="text-caption text-muted-foreground">
            {t('optionCount', {
              count: poll.options.length,
              max: MAX_POLL_OPTIONS,
            })}
          </span>
        </div>
        <ol className="grid gap-2">
          {poll.options.map((option, index) => (
            // Options have no id until saved; their place is their identity.
            <li key={index} className="flex items-center gap-2">
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-card text-label font-bold text-muted-foreground"
              >
                {format.number(index + 1)}
              </span>
              <label htmlFor={`${ids}-option-${index}`} className="sr-only">
                {t('optionLabel', { index: index + 1 })}
              </label>
              <Input
                id={`${ids}-option-${index}`}
                value={option}
                maxLength={MAX_POLL_OPTION}
                placeholder={t('optionPlaceholder', { index: index + 1 })}
                onChange={(event) => setOption(index, event.target.value)}
                className="bg-background"
              />
              {poll.options.length > MIN_POLL_OPTIONS ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('removeOption', { index: index + 1 })}
                  title={t('removeOption', { index: index + 1 })}
                  onClick={() => removeOption(index)}
                >
                  <X aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
        {poll.options.length < MAX_POLL_OPTIONS ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-1 justify-self-start"
            onClick={() =>
              onChange({ ...poll, options: [...poll.options, ''] })
            }
          >
            <Plus aria-hidden />
            {t('addOption')}
          </Button>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t pt-3">
        <label
          htmlFor={`${ids}-multi`}
          className="text-label font-medium text-foreground"
        >
          {t('multiSelect')}
        </label>
        <Switch
          id={`${ids}-multi`}
          checked={poll.multiSelect}
          onCheckedChange={(multiSelect) => onChange({ ...poll, multiSelect })}
        />
      </div>
      {showRequired ? (
        <p role="alert" className="text-label text-destructive">
          {t('required', { count: MIN_POLL_OPTIONS })}
        </p>
      ) : null}
    </div>
  )
}

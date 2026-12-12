'use client'

import * as React from 'react'
import { XIcon } from 'lucide-react'

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { OverlayScrollArea } from '@/components/ui/overlay-scroll-area'
import { cn } from '@/lib/utils'

const SIZE_CLASS = {
  sm: 'max-w-md sm:max-w-md',
  md: 'max-w-lg sm:max-w-lg',
  lg: 'max-w-xl sm:max-w-xl',
  xl: 'max-w-3xl sm:max-w-3xl',
  '2xl': 'max-w-4xl sm:max-w-4xl',
} as const

export type AppDialogSize = keyof typeof SIZE_CLASS

type AppDialogProps = {
  open: boolean
  /** Called on the close button, Esc and a backdrop click (unless disabled). */
  onClose: () => void
  /** Accessible name of the close button; pass t("common.close"). */
  closeLabel: string
  title?: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  iconClassName?: string
  badge?: React.ReactNode
  /** Replaces the header; give `ariaLabel` so the dialog keeps a name. */
  customHeader?: React.ReactNode
  /** Names the dialog when there is no `title` (a custom header). */
  ariaLabel?: string
  headerBorder?: boolean
  size?: AppDialogSize
  children: React.ReactNode
  footer?: React.ReactNode
  footerClassName?: string
  bodyClassName?: string
  scrollAreaClassName?: string
  noBodyPadding?: boolean
  /** Wraps body and footer in a `<form>`, so a footer submit button submits. */
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void
  /** Turns the form's native validation off, for a form that validates itself. */
  noValidate?: boolean
  /**
   * Runs when the dialog opens, before the default focus on the body's first
   * control; `event.preventDefault()` keeps the default from running.
   */
  onOpenAutoFocus?: (event: Event) => void
  closeOnBackdrop?: boolean
  closeOnEscape?: boolean
  className?: string
}

/**
 * The design's dialog shell (presentation `ui/Modal` @ cfc9734, FE-FND-13)
 * over the Radix `Dialog`, which brings the focus trap, Esc, focus return and
 * the title/description wiring. Header with an optional icon tile, subtitle
 * and badge; a body that scrolls under an overlay indicator; an optional
 * footer bar; an optional form wrapper.
 */
function AppDialog({
  open,
  onClose,
  closeLabel,
  title,
  subtitle,
  icon,
  iconClassName,
  badge,
  customHeader,
  ariaLabel,
  headerBorder = true,
  size = 'md',
  children,
  footer,
  footerClassName,
  bodyClassName,
  scrollAreaClassName,
  noBodyPadding = false,
  onSubmit,
  noValidate = false,
  onOpenAutoFocus,
  closeOnBackdrop = true,
  closeOnEscape = true,
  className,
}: AppDialogProps) {
  const bodyRef = React.useRef<HTMLDivElement>(null)
  // The subtitle is only rendered in the built-in header.
  const hasDescription =
    Boolean(subtitle) && !customHeader && title !== undefined
  const content = (
    <>
      <OverlayScrollArea
        ref={bodyRef}
        className={cn('flex-1', scrollAreaClassName)}
        scrollClassName={cn(!noBodyPadding && 'p-5', bodyClassName)}
      >
        {children}
      </OverlayScrollArea>
      {footer ? (
        <div
          data-slot="app-dialog-footer"
          className={cn(
            'flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-ink-900/8 bg-white px-5 py-3.5 dark:border-white/8 dark:bg-ink-900',
            footerClassName
          )}
        >
          {footer}
        </div>
      ) : null}
    </>
  )

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={closeLabel}
        showCloseButton={false}
        // Without a subtitle there is no description: say so to Radix, so it
        // neither points at a missing id nor warns.
        {...(hasDescription ? {} : { 'aria-describedby': undefined })}
        // Focus the first control of the body, not the header's close button
        // that comes first in the DOM; fall back to Radix's default.
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event)
          if (event.defaultPrevented) return
          const first = bodyRef.current?.querySelector<HTMLElement>(
            'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
          if (first) {
            event.preventDefault()
            first.focus()
          }
        }}
        onEscapeKeyDown={(event) => {
          if (!closeOnEscape) event.preventDefault()
        }}
        onInteractOutside={(event) => {
          if (!closeOnBackdrop) event.preventDefault()
        }}
        overlayClassName="bg-ink-950/55 duration-150"
        className={cn(
          'flex max-h-[90vh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-md border-ink-900/12 bg-white p-0 shadow-panel duration-150 dark:border-white/12 dark:bg-ink-900',
          SIZE_CLASS[size],
          className
        )}
      >
        {customHeader ? (
          <>
            <DialogTitle className="sr-only">{ariaLabel}</DialogTitle>
            {customHeader}
          </>
        ) : title !== undefined ? (
          <div
            data-slot="app-dialog-header"
            className={cn(
              'flex shrink-0 items-center justify-between gap-3 px-5 py-4',
              headerBorder && 'border-b border-ink-900/8 dark:border-white/8'
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {icon ? (
                <div
                  aria-hidden="true"
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-md border border-ink-900/8 bg-ink-50 text-ink-700 dark:border-white/10 dark:bg-white/6 dark:text-ink-200',
                    iconClassName
                  )}
                >
                  {icon}
                </div>
              ) : null}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <DialogTitle className="truncate text-body-lg font-bold text-ink-900 dark:text-white">
                    {title}
                  </DialogTitle>
                  {badge}
                </div>
                {hasDescription ? (
                  <DialogDescription className="mt-0.5 text-label leading-5 text-ink-500 dark:text-ink-400">
                    {subtitle}
                  </DialogDescription>
                ) : null}
              </div>
            </div>
            <DialogClose
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-900/5 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label={closeLabel}
            >
              <XIcon aria-hidden="true" className="size-4" />
            </DialogClose>
          </div>
        ) : (
          <DialogTitle className="sr-only">{ariaLabel}</DialogTitle>
        )}
        {onSubmit ? (
          <form
            onSubmit={onSubmit}
            noValidate={noValidate}
            className="flex min-h-0 flex-1 flex-col"
          >
            {content}
          </form>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">{content}</div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export { AppDialog }

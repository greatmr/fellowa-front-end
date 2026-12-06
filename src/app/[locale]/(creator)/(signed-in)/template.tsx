import type { ReactNode } from 'react'

import { PageEnter } from '@/components/layout/page-enter'

/**
 * A template remounts when the segment below its layout changes, so this
 * one animates every navigation between panel pages. It sits in
 * `(signed-in)` rather than `(creator)` since FE-PAGE-06: a `(creator)`
 * template would only see `(signed-in)` ↔ `me` and stay still between panel
 * pages. `/me` has its own (`me/template.tsx`).
 */
export default function SignedInTemplate({
  children,
}: {
  children: ReactNode
}) {
  return <PageEnter>{children}</PageEnter>
}

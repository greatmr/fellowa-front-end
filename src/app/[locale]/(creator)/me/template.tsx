import type { ReactNode } from 'react'

import { PageEnter } from '@/components/layout/page-enter'

/** `/me` enters like the panel pages (`(signed-in)/template.tsx`). */
export default function OwnPageTemplate({ children }: { children: ReactNode }) {
  return <PageEnter>{children}</PageEnter>
}

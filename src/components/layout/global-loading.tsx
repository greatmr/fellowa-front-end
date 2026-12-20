'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'

export function GlobalLoading() {
  const t = useTranslations('common')

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="grid min-h-dvh place-items-center"
    >
      <div role="status" aria-label={t('loading')}>
        <Image
          src="/fellowa-loading.svg"
          alt=""
          width={105}
          height={85}
          loading="eager"
          unoptimized
        />
      </div>
    </main>
  )
}

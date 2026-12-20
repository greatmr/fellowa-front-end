import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { notFound } from 'next/navigation'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'

import { AppProviders } from '@/components/providers/app-providers'
import { getDirection, routing } from '@/i18n/routing'
import { cn } from '@/lib/utils'

import '../globals.css'

/*
 * Vazirmatn, the fallback under the brand face. Ravi (FE-FND-03) is loaded by
 * plain @font-face in globals.css because its files are gitignored and
 * next/font/local would fail the build without them; globals.css builds
 * `--font-brand` per locale on top of this variable. The two files are subsets
 * of one face with no unicode-range, so the browser checks them last to first
 * per character. Latin stays last so it serves the characters both contain
 * (space, NBSP, "A"), the same result as the upstream CSS.
 */
const vazirmatn = localFont({
  src: [
    {
      path: '../../../public/fonts/vazirmatn/vazirmatn-arabic-wght-normal.woff2',
      weight: '100 900',
      style: 'normal',
    },
    {
      path: '../../../public/fonts/vazirmatn/vazirmatn-latin-wght-normal.woff2',
      weight: '100 900',
      style: 'normal',
    },
  ],
  variable: '--font-vazirmatn',
  display: 'swap',
  // Only the fallback now: do not make every page download it ahead of Ravi.
  preload: false,
})

export const metadata: Metadata = {
  title: 'Fellowa',
  description: 'Creator subscription platform',
}

/** Royal Violet browser chrome (brand-600). */
export const viewport: Viewport = {
  themeColor: '#561d9a',
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  return (
    <html
      lang={locale}
      dir={getDirection(locale)}
      className={cn(vazirmatn.variable, 'h-full')}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <AppProviders>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}

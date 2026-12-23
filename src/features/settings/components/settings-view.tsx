import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { LanguageSwitch } from '@/components/common/language-switch'
import { ThemeSwitch } from '@/components/common/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FirstPasswordForm } from '@/features/settings/components/first-password-form'
import { PasswordForm } from '@/features/settings/components/password-form'
import { PublicPageSettings } from '@/features/settings/components/public-page-settings'
import { PersonalForm } from '@/features/settings/components/personal-form'
import type {
  PasswordState,
  PersonalDetails,
} from '@/features/settings/types/settings'
import { Link } from '@/i18n/navigation'

/**
 * Account settings (FE-SET-01; presentation `SettingsView` @ fdb5f6c): the
 * account's preferences only. How the page presents its creator — the
 * page's public name among it (FQ-17) — is edited in the edit-profile dialog
 * on `/me` (FQ-41, FE-PAGE-07). The private first/last name are a separate,
 * owner-only record (Q-63). Its sign-in provider banner (Google / phone code) and phone
 * sign-in are not ported. An account without a password sets its first one
 * here (FE-AUTH-05); one with a password changes it.
 */
export function SettingsView({
  viewerId,
  email,
  alias,
  isVerified,
  personal,
  password,
  showPublicStats = null,
  heading,
}: {
  viewerId: number
  email: string | null
  /** The username, shown as `@alias` (FQ-37); `null` before it is chosen. */
  alias: string | null
  isVerified: boolean
  personal: PersonalDetails
  password: PasswordState
  /** `null`: no page, or not readable. */
  showPublicStats?: boolean | null
  heading: ReactNode
}) {
  const t = useTranslations('settings')

  return (
    <div className="grid gap-6">
      {heading}

      <Section title={t('account.title')}>
        <dl className="grid gap-1">
          <dt className="text-label text-muted-foreground">
            {t('account.username')}
          </dt>
          <dd className="mb-3 text-body font-semibold">
            {alias ? (
              <bdi dir="ltr">@{alias}</bdi>
            ) : (
              <span className="text-muted-foreground">
                {t('account.noUsername')}
              </span>
            )}
          </dd>
          <dt className="text-label text-muted-foreground">
            {t('account.email')}
          </dt>
          <dd className="flex flex-wrap items-center gap-2 text-body font-semibold">
            {email ? (
              <>
                <bdi dir="ltr">{email}</bdi>
                <Badge variant={isVerified ? 'money' : 'amber'}>
                  {isVerified ? t('account.verified') : t('account.unverified')}
                </Badge>
              </>
            ) : (
              // A phone-only account: its verified phone is not this row's.
              <span className="text-muted-foreground">
                {t('account.noEmail')}
              </span>
            )}
          </dd>
        </dl>
      </Section>

      <Section
        title={t('personal.title')}
        description={t('personal.description')}
      >
        <PersonalForm viewerId={viewerId} initial={personal} />
      </Section>

      {password.hasPassword ? (
        <Section title={t('password.title')}>
          <PasswordForm viewerId={viewerId} email={email} />
        </Section>
      ) : (
        <Section
          title={t('firstPassword.title')}
          description={t('firstPassword.description')}
        >
          {password.hasDisplayName ? (
            <FirstPasswordForm viewerId={viewerId} email={email} />
          ) : (
            // `PUT /auth/account` needs the account's name; the account step
            // takes a name and a password together, then comes back here.
            <div className="grid justify-items-start gap-3">
              <p className="text-body-sm text-muted-foreground">
                {t('firstPassword.needsName')}
              </p>
              <Button asChild variant="outline">
                <Link
                  href={{
                    pathname: '/auth/account',
                    query: { returnTo: '/settings' },
                  }}
                >
                  {t('firstPassword.needsNameAction')}
                </Link>
              </Button>
            </div>
          )}
        </Section>
      )}

      {showPublicStats === null ? null : (
        <Section
          title={t('publicPage.title')}
          description={t('publicPage.description')}
        >
          <PublicPageSettings viewerId={viewerId} initial={showPublicStats} />
        </Section>
      )}

      <Section title={t('appearance.title')}>
        <div className="space-y-4">
          <ThemeSwitch />
          <LanguageSwitch />
        </div>
      </Section>
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Card className="gap-4 px-5 py-5 sm:px-6">
      <div className="grid gap-1">
        <h2 className="text-subtitle font-bold">{title}</h2>
        {description ? (
          <p className="text-body-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </Card>
  )
}

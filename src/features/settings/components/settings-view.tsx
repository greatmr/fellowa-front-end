import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { ErrorState } from '@/components/common/error-state'
import { LanguageSwitch } from '@/components/common/language-switch'
import { ThemeSwitch } from '@/components/common/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FirstPasswordForm } from '@/features/settings/components/first-password-form'
import { PageNameForm } from '@/features/settings/components/page-name-form'
import { PasswordForm } from '@/features/settings/components/password-form'
import { PersonalForm } from '@/features/settings/components/personal-form'
import type {
  PageNameState,
  PasswordState,
  PersonalDetails,
} from '@/features/settings/types/settings'
import { Link } from '@/i18n/navigation'

/**
 * Account settings (FE-SET-01; presentation `SettingsView` @ fdb5f6c). The
 * prototype's single "display name" is the name at the top of the page: it is
 * the page's public name here (FE-AUTH-03, FQ-17), edited only once the
 * account has a page. The private first/last name are a separate, owner-only
 * record (Q-63). Its sign-in provider banner (Google / phone code) and phone
 * sign-in are not ported. An account without a password sets its first one
 * here (FE-AUTH-05); one with a password changes it.
 */
export function SettingsView({
  viewerId,
  email,
  alias,
  isVerified,
  personal,
  page,
  password,
  heading,
}: {
  viewerId: number
  email: string | null
  /** The username, shown as `@alias` (FQ-37); `null` before it is chosen. */
  alias: string | null
  isVerified: boolean
  personal: PersonalDetails
  /** `null` when it could not be read. */
  page: PageNameState | null
  password: PasswordState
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
              // The page section below offers the address step.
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
        title={t('pageName.title')}
        description={t('pageName.description')}
      >
        {page === null ? (
          <ErrorState title={t('pageName.unavailable')} className="py-8" />
        ) : page.hasPage ? (
          <PageNameForm viewerId={viewerId} initial={page.pageName} />
        ) : (
          <div className="grid justify-items-start gap-3">
            <p className="text-body-sm text-muted-foreground">
              {t('pageName.noPage')}
            </p>
            <Button asChild variant="outline">
              {/* FE-ONB-02 (FQ-20): the address step, then back here. */}
              <Link
                href={{
                  pathname: '/auth/url',
                  query: { returnTo: '/settings' },
                }}
              >
                {t('pageName.noPageAction')}
              </Link>
            </Button>
          </div>
        )}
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

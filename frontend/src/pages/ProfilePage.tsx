import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useOutletContext } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { cabinetPath } from '../auth/guards'
import { PasswordForm } from './PasswordForm'
import { ProfileForm } from './ProfileForm'
import { FrameBanner } from '../ui/AppFrame'
import { Page, PageIntro } from '../ui/Page'
import { cabinetTitle } from '../ui/Rail'
import { Section } from '../ui/Section'
import { Text } from '../ui/Text'
import { TitleBar } from '../ui/TitleBar'

export function ProfilePage() {
  const { t } = useTranslation()
  const { state } = useAuth()
  const wide = useOutletContext<boolean>()
  const navigate = useNavigate()
  const intro = useRef<HTMLDivElement>(null)
  // Which form is sending a request; the other form's button waits (R3-S11).
  const [sending, setSending] = useState<'profile' | 'password'>()
  if (state.status !== 'user') {
    return null
  }
  const { user } = state
  return (
    <Page>
      <TitleBar
        title={t('profile.title')}
        reading
        back={
          wide
            ? undefined
            : {
                label: t(cabinetTitle[user.role]),
                onClick: () => void navigate(cabinetPath[user.role]),
                avoidBelow: intro,
              }
        }
      />
      <PageIntro ref={intro}>
        <FrameBanner />
        <Text wrap>{t('profile.email', { email: user.email })}</Text>
      </PageIntro>
      <Section title={t('profile.profileHeading')}>
        <ProfileForm
          user={user}
          disabled={sending === 'password'}
          onSendingChange={(value) => setSending(value ? 'profile' : undefined)}
        />
      </Section>
      <Section title={t('profile.passwordHeading')}>
        <PasswordForm
          disabled={sending === 'profile'}
          onSendingChange={(value) =>
            setSending(value ? 'password' : undefined)
          }
        />
      </Section>
    </Page>
  )
}

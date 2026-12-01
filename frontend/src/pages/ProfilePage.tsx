import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthProvider'
import { PasswordForm } from './PasswordForm'
import { ProfileForm } from './ProfileForm'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { Section } from '../ui/Section'
import { Text } from '../ui/Text'
import { Title } from '../ui/Title'

export function ProfilePage() {
  const { t } = useTranslation()
  const { state } = useAuth()
  // Which form is sending a request; the other form's button waits (R3-S11).
  const [sending, setSending] = useState<'profile' | 'password'>()
  if (state.status !== 'user') {
    return null
  }
  const { user } = state
  return (
    <Page>
      <Title tabIndex={-1}>{t('profile.title')}</Title>
      <FrameBanner />
      <Text wrap>{t('profile.email', { email: user.email })}</Text>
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

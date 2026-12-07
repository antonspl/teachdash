import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { Title } from '../ui/Title'
import { TitleBar } from '../ui/TitleBar'

// The `*` route sits inside AppFrame. A signed-in user gets the frame; while the session
// check loads there is plain text; anonymous and startup error get the bare page, which
// never depends on the backend (web-client R44).
export function NotFoundPage() {
  const { t } = useTranslation()
  const { state } = useAuth()
  const [sawUser, setSawUser] = useState(false)
  if (state.status === 'user' && !sawUser) {
    setSawUser(true)
  }

  if (state.status === 'loading') {
    return (
      <Page>
        <Text>{t('ui.loading')}</Text>
      </Page>
    )
  }
  // Log out and a session end leave the page for /login; a visit that was anonymous
  // from the start stays on the bare page.
  if (state.status === 'anonymous' && sawUser) {
    return <Navigate to="/login" replace />
  }

  const signedIn = state.status === 'user'
  return (
    <Page>
      {signedIn ? (
        <>
          <TitleBar title={t('notFound.title')} reading />
          <FrameBanner />
        </>
      ) : (
        <Title>{t('notFound.title')}</Title>
      )}
      <Text>{t('notFound.message')}</Text>
      <TextLink to="/">{t('notFound.home')}</TextLink>
    </Page>
  )
}

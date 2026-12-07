import { useTranslation } from 'react-i18next'
import { useAuth, type Role } from '../auth/AuthProvider'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { cabinetTitle } from '../ui/Rail'
import { TitleBar } from '../ui/TitleBar'

export function CabinetPage({ role }: { role: Extract<Role, 'STUDENT'> }) {
  const { t } = useTranslation()
  const { state } = useAuth()
  if (state.status !== 'user') {
    return null
  }
  return (
    <Page>
      <TitleBar title={t(cabinetTitle[role])} reading />
      <FrameBanner />
    </Page>
  )
}

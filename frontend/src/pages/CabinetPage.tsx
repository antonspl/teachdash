import { useTranslation } from 'react-i18next'
import { useAuth, type Role } from '../auth/AuthProvider'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { Title } from '../ui/Title'

const titleKey = {
  TEACHER: 'cabinet.teacher',
  STUDENT: 'cabinet.student',
} as const

export function CabinetPage({ role }: { role: Exclude<Role, 'ADMIN'> }) {
  const { t } = useTranslation()
  const { state } = useAuth()
  if (state.status !== 'user') {
    return null
  }
  return (
    <Page>
      <Title tabIndex={-1}>{t(titleKey[role])}</Title>
      <FrameBanner />
    </Page>
  )
}

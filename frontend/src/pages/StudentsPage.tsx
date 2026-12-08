import { useTranslation } from 'react-i18next'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'

export function StudentsPage() {
  const { t } = useTranslation()
  return (
    <Page layout="full">
      <PageHeader title={t('rail.students')} phoneTitleBar />
      <FrameBanner />
    </Page>
  )
}

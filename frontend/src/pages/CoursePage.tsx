import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { Page } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'

// The title the Courses list passes in the link state, so the h1 exists at navigation time.
function stateTitle(state: unknown): string | undefined {
  const title = (state as { title?: unknown } | null)?.title
  return typeof title === 'string' && title !== '' ? title : undefined
}

export function CoursePage() {
  const { t } = useTranslation()
  const location = useLocation()
  const title = stateTitle(location.state) ?? t('lessons.pageTitleFallback')
  return (
    <Page layout="full">
      <PageHeader title={title} phoneTitleBar />
    </Page>
  )
}

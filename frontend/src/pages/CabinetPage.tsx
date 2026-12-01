import { useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth, type Role } from '../auth/AuthProvider'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { Title } from '../ui/Title'
import { Toolbar } from '../ui/Toolbar'
import { useIsWide } from '../ui/useIsWide'

const titleKey = {
  ADMIN: 'cabinet.admin',
  TEACHER: 'cabinet.teacher',
  STUDENT: 'cabinet.student',
} as const

// The header, the rail and the logout banner's state belong to the app frame.
// `toolbar` is the content of the admin's action bar: under the header below 64rem,
// inside `<main>` above the page at 64rem and wider.
export function CabinetPage({
  role,
  children,
  toolbar,
}: {
  role: Role
  children?: ReactNode
  toolbar?: ReactNode
}) {
  const { t } = useTranslation()
  const { state } = useAuth()
  const wide = useIsWide()
  const focusHandoverRef = useRef(false)
  if (state.status !== 'user') {
    return null
  }
  const bar = toolbar ? (
    <Toolbar inMain={wide} focusHandoverRef={focusHandoverRef}>
      {toolbar}
    </Toolbar>
  ) : null
  return (
    <>
      {wide ? null : bar}
      <Page>
        {wide ? bar : null}
        <Title tabIndex={-1}>{t(titleKey[role])}</Title>
        <FrameBanner />
        {children}
      </Page>
    </>
  )
}

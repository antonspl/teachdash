import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { useAuth, type Role } from '../auth/AuthProvider'
import { FrameBanner } from '../ui/AppFrame'
import { Page } from '../ui/Page'
import { cabinetTitle } from '../ui/Rail'
import { StatusMessage } from '../ui/StatusMessage'
import { TitleBar } from '../ui/TitleBar'

// The teacher's name the join page passed in the navigation state, if any.
function joinedTeacher(state: unknown): string | undefined {
  if (typeof state === 'object' && state !== null && 'joined' in state) {
    return typeof state.joined === 'string' ? state.joined : undefined
  }
  return undefined
}

export function CabinetPage({ role }: { role: Extract<Role, 'STUDENT'> }) {
  const { t } = useTranslation()
  const { state } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  // Copied once in the initialiser, so a second render under strict mode keeps it; the
  // history entry is replaced without it, so a reload or a return does not show it again.
  const [joined] = useState(() => joinedTeacher(location.state))
  useEffect(() => {
    if (joinedTeacher(location.state) !== undefined) {
      void navigate(location.pathname + location.search, {
        replace: true,
        state: null,
      })
    }
  }, [location, navigate])
  // The join page's button is gone and the frame does not focus on a replace: the h1 takes
  // focus, and the status is the next text in reading order.
  const title = useRef<HTMLHeadingElement>(null)
  const signedIn = state.status === 'user'
  useEffect(() => {
    if (joined !== undefined && signedIn) {
      title.current?.focus()
    }
  }, [joined, signedIn])
  if (state.status !== 'user') {
    return null
  }
  return (
    <Page>
      <TitleBar title={t(cabinetTitle[role])} reading titleRef={title} />
      {joined === undefined ? null : (
        <StatusMessage tone="neutral">
          {t('join.joined', { teacher: joined })}
        </StatusMessage>
      )}
      <FrameBanner />
    </Page>
  )
}

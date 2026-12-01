import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigationType } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { cabinetPath } from '../auth/guards'
import { AppHeader } from './AppHeader'
import styles from './AppFrame.module.css'
import { isProfilePath, Rail } from './Rail'
import { StatusMessage } from './StatusMessage'
import { useIsWide } from './useIsWide'

// The banner text, translated when the failure happened: an error already on screen
// does not change language by itself (web-client R20).
const LogoutFailed = createContext<string | undefined>(undefined)

/** The failed Log out banner; pages render it under their h1, inside `<main>`. */
export function FrameBanner() {
  const message = useContext(LogoutFailed)
  return message === undefined ? null : (
    <StatusMessage tone="danger">{message}</StatusMessage>
  )
}

// After a view change the new page's h1 gets focus. Not on the first render, and not on
// REPLACE: redirects, signing in and first loads are not a view change the person made.
// The last handled key (not "first run") keeps StrictMode's second effect run quiet.
function useFocusHeadingOnNavigation(column: RefObject<HTMLElement | null>) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const handledKey = useRef(location.key)
  useEffect(() => {
    if (handledKey.current === location.key) return
    handledKey.current = location.key
    if (navigationType === 'REPLACE') return
    column.current?.querySelector('h1')?.focus()
  }, [location.key, navigationType, column])
}

type Departure = { wide: boolean; hadFocus: boolean }

// Wraps the rail or the header (both carry `data-frame-layout`); keyed by layout, so a
// layout switch unmounts it and its cleanup sees where focus was while the old DOM is
// still in place.
function LayoutSlot({
  wide,
  departure,
  profileButton,
  children,
}: {
  wide: boolean
  departure: RefObject<Departure | undefined>
  profileButton: RefObject<HTMLButtonElement | null>
  children: ReactNode
}) {
  useLayoutEffect(() => {
    const read = () => profileButton.current
    return () => {
      const active = document.activeElement
      departure.current = {
        wide,
        hadFocus:
          active instanceof HTMLElement &&
          (active === read() ||
            active.closest('[data-frame-layout], [role="menu"]') !== null),
      }
    }
  }, [wide, departure, profileButton])
  return children
}

export function AppFrame() {
  const { state, logout } = useAuth()
  const wide = useIsWide()
  const location = useLocation()
  // A failed Log out belongs to the view (location and layout) it happened in: another
  // view drops it for good, so coming back to the first view does not bring it back.
  const view = `${location.key}:${wide}`
  const [shownView, setShownView] = useState(view)
  const [failed, setFailed] = useState<{ view: string; message: string }>()
  if (shownView !== view) {
    setShownView(view)
    setFailed(undefined)
  }
  const logoutMessage = failed?.view === view ? failed.message : undefined
  const column = useRef<HTMLDivElement>(null)
  const profileButton = useRef<HTMLButtonElement>(null)
  const departure = useRef<Departure>(undefined)
  const { t } = useTranslation()
  useFocusHeadingOnNavigation(column)

  // The layout switched: if focus was on a frame control (the rail, the header or the
  // menu), it goes to the Profile button of the layout now shown, never to <body>.
  useLayoutEffect(() => {
    const left = departure.current
    if (!left || left.wide === wide) return
    departure.current = undefined
    if (left.hadFocus) profileButton.current?.focus()
  }, [wide])

  const onLogout = useCallback(() => {
    setFailed(undefined)
    logout().catch(() => setFailed({ view, message: t('header.logoutError') }))
  }, [logout, view, t])

  const user = state.status === 'user' ? state.user : undefined
  const onProfile = isProfilePath(location.pathname)

  return (
    <LogoutFailed value={logoutMessage}>
      <div className={user && wide ? styles.withRail : undefined}>
        {user ? (
          <LayoutSlot
            key={wide ? 'rail' : 'header'}
            wide={wide}
            departure={departure}
            profileButton={profileButton}
          >
            {wide ? (
              <Rail
                user={user}
                profileButton={profileButton}
                onLogout={onLogout}
              />
            ) : (
              <AppHeader
                userName={user.name}
                roleLabel={t(`roles.${user.role}`)}
                navLabel={t(
                  onProfile ? 'header.backToCabinet' : 'header.profile',
                )}
                navTo={onProfile ? cabinetPath[user.role] : '/profile'}
                navRef={profileButton}
                onLogout={onLogout}
              />
            )}
          </LayoutSlot>
        ) : null}
        <div ref={column} className={styles.column}>
          <Outlet />
        </div>
      </div>
    </LogoutFailed>
  )
}

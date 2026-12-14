import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigationType } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import styles from './AppFrame.module.css'
import { LeaveGuardProvider } from './LeaveGuard'
import { MAIN_ID } from './Page'
import { Rail } from './Rail'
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

// A page marks a push that changes only its query string (a pager press) with this state, so
// the frame does not treat it as a view change (web-client R36).
export const OWN_QUERY_CHANGE = { ownQueryChange: true } as const

// After a view change the new page's h1 gets focus. Not on the first render, and not on
// REPLACE: redirects, signing in and first loads are not a view change the person made.
// Not either when only the query string changed and that was a Back or Forward or the page's
// own push; a link to the same path with another query is still a view change.
// The last handled key and path (not "first run") keep StrictMode's second effect run quiet.
function useFocusHeadingOnNavigation(column: RefObject<HTMLElement | null>) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const handledKey = useRef(location.key)
  const handledPath = useRef(location.pathname)
  const ownQuery =
    (location.state as typeof OWN_QUERY_CHANGE | null)?.ownQueryChange === true
  useEffect(() => {
    if (handledKey.current === location.key) return
    handledKey.current = location.key
    const samePath = handledPath.current === location.pathname
    handledPath.current = location.pathname
    if (navigationType === 'REPLACE') return
    if (samePath && (navigationType === 'POP' || ownQuery)) return
    column.current?.querySelector('h1')?.focus()
  }, [location.key, location.pathname, navigationType, ownQuery, column])
}

export function AppFrame() {
  const { state, logout } = useAuth()
  const departingControlHadFocus = useRef(false)
  const captureFocus = useCallback(() => {
    // Read focus before React can remove the old navigation or Back button.
    departingControlHadFocus.current = Boolean(
      document.activeElement?.closest('[data-frame-layout], [data-frame-back]'),
    )
  }, [])
  const wide = useIsWide(captureFocus)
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
  const { t } = useTranslation()
  useFocusHeadingOnNavigation(column)

  // The navigation remounts to close its menu, but the outlet and page controls stay.
  useLayoutEffect(() => {
    if (departingControlHadFocus.current) {
      departingControlHadFocus.current = false
      profileButton.current?.focus({ preventScroll: true })
    }
  }, [wide])

  const onLogout = useCallback(() => {
    setFailed(undefined)
    logout().catch(() => setFailed({ view, message: t('header.logoutError') }))
  }, [logout, view, t])

  const user = state.status === 'user' ? state.user : undefined
  const navigation = user ? (
    <Rail
      user={user}
      wide={wide}
      profileButton={profileButton}
      onLogout={onLogout}
    />
  ) : null

  return (
    // The page registers its unsaved changes; the rail asks it before it leaves (R8).
    <LeaveGuardProvider>
      <LogoutFailed value={logoutMessage}>
        {/* Only the signed-in frame has navigation to skip; the anonymous and loading
            not-found pages stay bare (web-client R44). */}
        {user ? (
          <a
            href={`#${MAIN_ID}`}
            className={styles.skipLink}
            onClick={(event) => {
              // Move focus without adding a hash to the router's URL.
              event.preventDefault()
              document.getElementById(MAIN_ID)?.focus()
            }}
          >
            {t('frame.skipToMain')}
          </a>
        ) : null}
        <div className={user && (wide ? styles.withRail : styles.withTabs)}>
          {wide ? navigation : null}
          <div ref={column} className={styles.column}>
            <Outlet context={wide} />
          </div>
          {wide ? null : navigation}
        </div>
      </LogoutFailed>
    </LeaveGuardProvider>
  )
}

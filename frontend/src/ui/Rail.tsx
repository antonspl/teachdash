import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  Link,
  matchPath,
  useLocation,
  useMatch,
  useNavigate,
} from 'react-router'
import type { User } from '../auth/AuthProvider'
import { setUiLanguage } from '../i18n'
import { icons, type IconName } from './icons'
import { useLeaveGuard } from './LeaveGuard'
import { Menu, type MenuTriggerProps } from './Menu'
import styles from './Rail.module.css'
import { useUiLanguages } from './useUiLanguages'

export const cabinetTitle = {
  ADMIN: 'rail.teachers',
  TEACHER: 'rail.courses',
  STUDENT: 'cabinet.student',
} as const

type RoleItem = {
  to: string
  icon: IconName
  label: string
  // Route patterns on which the item is current: its own routes only.
  current: { path: string; end: boolean }[]
}

const roleItems: Record<User['role'], RoleItem[]> = {
  ADMIN: [
    {
      to: '/admin',
      icon: 'people',
      label: 'rail.teachers',
      current: [{ path: '/admin', end: false }],
    },
  ],
  TEACHER: [
    {
      to: '/teacher',
      icon: 'book',
      label: 'rail.courses',
      current: [
        { path: '/teacher', end: true },
        { path: '/teacher/courses', end: false },
      ],
    },
    {
      to: '/teacher/students',
      icon: 'people',
      label: 'rail.students',
      current: [{ path: '/teacher/students', end: false }],
    },
  ],
  STUDENT: [
    {
      to: '/student',
      icon: 'home',
      label: 'rail.home',
      current: [
        { path: '/student', end: true },
        { path: '/student/courses', end: false },
      ],
    },
    {
      to: '/student/teachers',
      icon: 'people',
      label: 'rail.teachers',
      current: [{ path: '/student/teachers', end: false }],
    },
  ],
}

// The frame wants the Profile button of the layout shown, to hand focus over.
const ProfileButtonRef =
  createContext<RefObject<HTMLButtonElement | null> | null>(null)

// Defined once, so the opener keeps its identity (and its focus) across renders.
function ProfileTrigger({ ref, ...props }: MenuTriggerProps) {
  const { t } = useTranslation()
  const onProfile = useMatch('/profile') !== null
  const frameRef = useContext(ProfileButtonRef)
  const Icon = icons.profile
  const Chevron = icons.chevRight
  return (
    <button
      {...props}
      ref={(node) => {
        ref.current = node
        if (frameRef) frameRef.current = node
      }}
      type="button"
      className={styles.item}
      aria-current={onProfile ? 'page' : undefined}
    >
      <span className={styles.iconRow}>
        <Icon size="rail" />
        <Chevron size="small" />
      </span>
      <span>{t('header.profile')}</span>
    </button>
  )
}

// The role destination and Profile menu are shared across both layouts.
export function Rail({
  user,
  wide,
  profileButton,
  onLogout,
}: {
  user: User
  wide: boolean
  profileButton: RefObject<HTMLButtonElement | null>
  onLogout: () => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // While the page has unsaved changes, a plain click on a rail link, "Profile" or "Log out"
  // asks "Discard changes?" first; the leave runs once it is confirmed (web-content-items
  // R8-S25, R8-S37). Idle otherwise.
  const guard = useLeaveGuard()
  const { codes, labels, current } = useUiLanguages()
  const { pathname } = useLocation()
  const roleLinks = roleItems[user.role]
  const nav = useRef<HTMLElement>(null)
  const [touchPressed, setTouchPressed] = useState<string>()

  useLayoutEffect(() => {
    const bar = nav.current
    if (wide || !bar || typeof ResizeObserver === 'undefined') return
    const property = '--tabbar-occupied-height'
    const rootStyle = document.documentElement.style
    const reserveBarHeight = () => {
      const height = bar.getBoundingClientRect().height
      if (height > 0) rootStyle.setProperty(property, `${height}px`)
    }
    const observer = new ResizeObserver(reserveBarHeight)
    observer.observe(bar, { box: 'border-box' })
    reserveBarHeight()
    return () => {
      observer.disconnect()
      rootStyle.removeProperty(property)
    }
  }, [wide])

  // Native :active can wait for touch release. Show the held state without
  // taking over the link or button's native activation or pointer capture.
  function startTouchPress(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch' || !event.isPrimary) return
    const target =
      event.target instanceof Element ? event.target.closest('button, a') : null
    if (target?.parentElement !== event.currentTarget) return
    setTouchPressed(
      target === profileButton.current
        ? 'profile'
        : (target?.getAttribute('href') ?? undefined),
    )
  }

  function endTouchPress(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch' && event.isPrimary) {
      setTouchPressed(undefined)
    }
  }

  const items = (
    <>
      {roleLinks.map((item) => {
        const Icon = icons[item.icon]
        const current = item.current.some((route) => matchPath(route, pathname))
        return (
          <Link
            key={item.to}
            to={item.to}
            className={styles.item}
            aria-current={current ? 'page' : undefined}
            data-touch-pressed={touchPressed === item.to ? '' : undefined}
            onClick={(event) => {
              // A prevented click is not followed by the router: it navigates on confirm.
              guard.guardClick(event, () => void navigate(item.to))
            }}
          >
            <Icon size="rail" />
            <span>{t(item.label)}</span>
          </Link>
        )
      })}
      <Menu
        trigger={ProfileTrigger}
        name={user.name}
        roleLabel={t(`roles.${user.role}`)}
        placement={wide ? 'right' : 'above'}
        groups={[
          {
            id: 'profile',
            actions: [
              {
                id: 'profile',
                label: t('header.profile'),
                icon: 'profile',
                href: '/profile',
                onSelect: (opener, event) => {
                  // A plain click: the router navigates, the browser does not load. With
                  // unsaved changes it asks first, and "Keep editing" returns to the menu
                  // button, since the menu has closed.
                  opener.focus()
                  const asked = guard.guardClick(
                    event,
                    () => void navigate('/profile'),
                    opener,
                  )
                  if (asked) return
                  event.preventDefault()
                  void navigate('/profile')
                },
              },
            ],
          },
          {
            id: 'language',
            label: t('uiLanguage.menuLabel'),
            actions: codes.map((code) => ({
              id: code,
              kind: 'radio' as const,
              checked: code === current,
              label: labels[code],
              lang: code,
              onSelect: (opener: HTMLButtonElement) => {
                opener.focus()
                void setUiLanguage(code)
              },
            })),
          },
          {
            id: 'logout',
            actions: [
              {
                id: 'logout',
                label: t('header.logout'),
                icon: 'logOut',
                onSelect: (opener) => {
                  opener.focus()
                  // Asks first with unsaved changes. The draft is dropped only when the
                  // page leaves, so a failed Log out keeps it and the guard (M22).
                  guard.leave(() => {
                    ;(profileButton.current ?? opener).focus()
                    onLogout()
                  }, opener)
                },
              },
            ],
          },
        ]}
      />
    </>
  )
  const navLabel = t('rail.label')

  return (
    <ProfileButtonRef value={profileButton}>
      {wide ? (
        <div className={styles.rail} data-frame-layout="rail">
          <p className={styles.wordmark} translate="no">
            {t('app.name')}
          </p>
          <nav className={styles.railNav} aria-label={navLabel}>
            {items}
          </nav>
        </div>
      ) : (
        <nav
          ref={nav}
          className={styles.tabBar}
          aria-label={navLabel}
          data-frame-layout="tabs"
          data-columns={roleLinks.length + 1}
          data-touch-pressed={
            touchPressed === 'profile' ? 'profile' : undefined
          }
          onPointerDown={startTouchPress}
          onPointerUp={endTouchPress}
          onPointerCancel={endTouchPress}
          onLostPointerCapture={endTouchPress}
          onContextMenu={() => setTouchPressed(undefined)}
        >
          {items}
        </nav>
      )}
    </ProfileButtonRef>
  )
}

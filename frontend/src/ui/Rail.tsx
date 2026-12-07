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
import { NavLink, useMatch, useNavigate } from 'react-router'
import { cabinetPath } from '../auth/guards'
import type { User } from '../auth/AuthProvider'
import { setUiLanguage } from '../i18n'
import { icons, type IconName } from './icons'
import { Menu, type MenuTriggerProps } from './Menu'
import styles from './Rail.module.css'
import { useUiLanguages } from './useUiLanguages'

export const cabinetTitle = {
  ADMIN: 'rail.teachers',
  TEACHER: 'cabinet.teacher',
  STUDENT: 'cabinet.student',
} as const

const cabinetIcon: Record<User['role'], IconName> = {
  ADMIN: 'people',
  TEACHER: 'home',
  STUDENT: 'home',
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
  const { codes, labels, current } = useUiLanguages()
  const Icon = icons[cabinetIcon[user.role]]
  const nav = useRef<HTMLElement>(null)
  const [touchPressed, setTouchPressed] = useState<'role' | 'profile'>()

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
    setTouchPressed(target === profileButton.current ? 'profile' : 'role')
  }

  function endTouchPress(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch' && event.isPrimary) {
      setTouchPressed(undefined)
    }
  }

  const items = (
    <>
      <NavLink to={cabinetPath[user.role]} end className={styles.item}>
        <Icon size="rail" />
        <span>{t(cabinetTitle[user.role])}</span>
      </NavLink>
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
                  // A plain click: the router navigates, the browser does not load.
                  event.preventDefault()
                  opener.focus()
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
                  onLogout()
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
          data-touch-pressed={touchPressed}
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

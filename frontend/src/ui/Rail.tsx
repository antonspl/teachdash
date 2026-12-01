import { createContext, useContext, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { cabinetPath } from '../auth/guards'
import type { User } from '../auth/AuthProvider'
import { setUiLanguage } from '../i18n'
import { icons, type IconName } from './icons'
import { Menu, type MenuTriggerProps } from './Menu'
import styles from './Rail.module.css'
import { useUiLanguages } from './useUiLanguages'

const cabinetTitle = {
  ADMIN: 'rail.teachers',
  TEACHER: 'cabinet.teacher',
  STUDENT: 'cabinet.student',
} as const

const cabinetIcon: Record<User['role'], IconName> = {
  ADMIN: 'people',
  TEACHER: 'home',
  STUDENT: 'home',
}

export function isProfilePath(pathname: string) {
  return pathname.replace(/\/+$/, '') === '/profile'
}

// The frame wants the Profile button of the layout shown, to hand focus over.
const ProfileButtonRef =
  createContext<RefObject<HTMLButtonElement | null> | null>(null)

// Defined once, so the opener keeps its identity (and its focus) across renders.
function ProfileTrigger({ ref, ...props }: MenuTriggerProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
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
      aria-current={isProfilePath(pathname) ? 'page' : undefined}
    >
      <span className={styles.iconRow}>
        <Icon size="rail" />
        <Chevron size="small" />
      </span>
      <span>{t('header.profile')}</span>
    </button>
  )
}

// The rail at 64rem and wider: the wordmark, the role's item and the Profile menu.
export function Rail({
  user,
  profileButton,
  onLogout,
}: {
  user: User
  profileButton: RefObject<HTMLButtonElement | null>
  onLogout: () => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { codes, labels, current } = useUiLanguages()
  const Icon = icons[cabinetIcon[user.role]]
  return (
    <ProfileButtonRef value={profileButton}>
      <div className={styles.rail} data-frame-layout>
        <p className={styles.wordmark} translate="no">
          {t('app.name')}
        </p>
        <nav className={styles.nav} aria-label={t('rail.label')}>
          <NavLink to={cabinetPath[user.role]} end className={styles.item}>
            <Icon size="rail" />
            <span>{t(cabinetTitle[user.role])}</span>
          </NavLink>
        </nav>
        <Menu
          trigger={ProfileTrigger}
          name={user.name}
          roleLabel={t(`roles.${user.role}`)}
          placement="right"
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
      </div>
    </ProfileButtonRef>
  )
}

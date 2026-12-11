import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { icons, type IconName } from './icons'
import styles from './ShortLinkList.module.css'

// A short list on the page background (the student's home): a full-width band below 64rem.
export function ShortLinkList({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <ul className={styles.list} aria-label={label}>
      {children}
    </ul>
  )
}

// A row that is a link: its visible title is its accessible name.
export function ShortLinkItem({
  to,
  state,
  children,
}: {
  to: string
  state?: unknown
  children: ReactNode
}) {
  return (
    <li className={styles.item}>
      <Link to={to} state={state} className={`${styles.row} ${styles.link}`}>
        <span className={styles.name}>{children}</span>
      </Link>
    </li>
  )
}

// A row that is not a link: a name, an icon slot before it (empty keeps the names aligned)
// and a state word at the end. `muted` is for a closed row; it is never colour alone.
export function ShortLinkStatusRow({
  icon,
  muted,
  state,
  children,
}: {
  icon?: IconName
  muted?: boolean
  state: string
  children: ReactNode
}) {
  const Icon = icon ? icons[icon] : undefined
  return (
    <li className={styles.item}>
      <div className={muted ? `${styles.row} ${styles.muted}` : styles.row}>
        <span className={styles.slot}>{Icon ? <Icon /> : null}</span>
        <span className={styles.name}>{children}</span>
        <span className={styles.state}>{state}</span>
      </div>
    </li>
  )
}

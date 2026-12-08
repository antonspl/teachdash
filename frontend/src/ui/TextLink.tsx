import type { ReactNode } from 'react'
import { Link } from 'react-router'
import styles from './TextLink.module.css'

export function TextLink({
  to,
  state,
  children,
}: {
  to: string
  state?: unknown
  children: ReactNode
}) {
  return (
    <Link to={to} state={state} className={styles.link}>
      {children}
    </Link>
  )
}

import type { ReactNode } from 'react'
import { TextLink } from './TextLink'
import styles from './BackLink.module.css'

// The wide layout's way back, above the h1; below 64rem the title bar's back button does it.
export function BackLink({
  to,
  children,
}: {
  to: string
  children: ReactNode
}) {
  return (
    <p className={styles.back}>
      <TextLink to={to}>{children}</TextLink>
    </p>
  )
}

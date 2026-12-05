import type { ReactNode } from 'react'
import styles from './ButtonRow.module.css'

// A group of buttons with a gap between them; wraps on narrow screens.
export function ButtonRow({
  children,
  flush,
}: {
  children: ReactNode
  flush?: boolean
}) {
  return (
    <div className={flush ? styles.row : `${styles.row} ${styles.spaced}`}>
      {children}
    </div>
  )
}

import type { ReactNode } from 'react'
import styles from './Toolbar.module.css'

// A bar under the header, its content on the right edge. `inMain`: it sits inside the
// page's `<main>` instead, with no bar spacing of its own.
export function Toolbar({
  children,
  inMain,
}: {
  children: ReactNode
  inMain?: boolean
}) {
  return (
    <div
      className={inMain ? `${styles.toolbar} ${styles.inMain}` : styles.toolbar}
    >
      {children}
    </div>
  )
}

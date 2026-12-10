import type { ReactNode } from 'react'
import styles from './Panel.module.css'

// The box of an inline panel: the same look as the issued-link box, for the states that have
// no link in it (loading, load error, no link). `reserve` is the text of the state that
// follows; it keeps the panel's height so nothing below it jumps.
export function Panel({
  children,
  reserve,
}: {
  children: ReactNode
  reserve?: string
}) {
  return (
    <section
      className={reserve ? `${styles.box} ${styles.reserve}` : styles.box}
      data-reserve={reserve}
    >
      {children}
    </section>
  )
}

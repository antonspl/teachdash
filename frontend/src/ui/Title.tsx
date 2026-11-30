import type { ReactNode, Ref } from 'react'
import styles from './Title.module.css'

// `tabIndex={-1}` makes the h1 a focus target for the app's focus rules, not a tab stop.
export function Title({
  children,
  tabIndex,
  ref,
}: {
  children: ReactNode
  tabIndex?: number
  ref?: Ref<HTMLHeadingElement>
}) {
  return (
    <h1 ref={ref} tabIndex={tabIndex} className={styles.title}>
      {children}
    </h1>
  )
}

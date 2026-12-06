import type { ReactNode, Ref } from 'react'
import styles from './Text.module.css'

// `wrap` lets a long word without spaces, such as an email, break across lines.
export function Text({
  children,
  wrap,
  ref,
}: {
  children: ReactNode
  wrap?: boolean
  ref?: Ref<HTMLParagraphElement>
}) {
  return (
    <p
      ref={ref}
      className={wrap ? `${styles.text} ${styles.wrap}` : styles.text}
    >
      {children}
    </p>
  )
}

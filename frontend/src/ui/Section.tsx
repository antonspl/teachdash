import type { ReactNode, Ref } from 'react'
import styles from './Section.module.css'

// A titled block of a page, such as one form.
export function Section({
  title,
  headingRef,
  children,
}: {
  title: string
  // For a page that moves focus to the heading (`tabIndex={-1}`: a focus target, not a tab stop).
  headingRef?: Ref<HTMLHeadingElement>
  children?: ReactNode
}) {
  return (
    <section className={styles.section}>
      <h2
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}
        className={styles.heading}
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

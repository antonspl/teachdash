import type { ReactNode, Ref } from 'react'
import styles from './PartOutline.module.css'

// The outline's list of parts, named by the caller ("Parts").
export function PartList({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <ul aria-label={label} className={styles.list}>
      {children}
    </ul>
  )
}

// A part's head: the name as a heading of level 2 that is a focus target only (a pick and a
// delete move focus here), "Delete" at the right of the first line and the other actions on
// a second line. The tab order is the visual order, so `deleteAction` comes first.
export function PartHead({
  title,
  headingRef,
  deleteAction,
  actions,
}: {
  title: string
  headingRef?: Ref<HTMLHeadingElement>
  deleteAction?: ReactNode
  actions?: ReactNode
}) {
  return (
    <li className={styles.part}>
      <div className={styles.name}>
        <h2 ref={headingRef} tabIndex={-1} className={styles.title}>
          {title}
        </h2>
        {deleteAction ? (
          <div className={styles.delete}>{deleteAction}</div>
        ) : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </li>
  )
}

// The row after the last part (or after the empty text) that holds "Add part": it keeps the
// button's own width instead of the body's full width.
export function AddPartRow({ children }: { children: ReactNode }) {
  return <div className={styles.add}>{children}</div>
}

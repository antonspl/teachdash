import type { ReactNode, Ref } from 'react'
import styles from './BuilderHeader.module.css'
import { TitleBar, type Back } from './TitleBar'

// The builder outline's header. Below 64rem it is the phone title bar (back button, parent
// line, the wrapping h1). From 64rem it is the h1 with, above it, the "Show lessons" button
// and the course name as a small muted line where the tree is not in place.
// `actions` is a wrapping row of the head's quiet buttons under the h1 (below 64rem the first
// row under the title bar); `reserveActions` keeps that row's height empty while the buttons
// cannot be shown yet, so nothing under the head moves when they come.
export function BuilderHeader({
  title,
  titleRef,
  back,
  course,
  treeButton,
  actions,
  reserveActions,
}: {
  title: string
  titleRef?: Ref<HTMLHeadingElement>
  // The phone title bar's back button and parent line; pass it only below 64rem.
  back?: Back
  course?: string
  treeButton?: ReactNode
  actions?: ReactNode
  reserveActions?: boolean
}) {
  return (
    <div className={styles.header}>
      {treeButton ? <div className={styles.tree}>{treeButton}</div> : null}
      {course ? <p className={styles.course}>{course}</p> : null}
      <TitleBar title={title} back={back} titleRef={titleRef} />
      {actions || reserveActions ? (
        <div className={styles.actions}>{actions}</div>
      ) : null}
    </div>
  )
}

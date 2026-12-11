import type { ReactNode, Ref } from 'react'
import styles from './BuilderHeader.module.css'
import { TitleBar, type Back } from './TitleBar'

// The builder outline's header. Below 64rem it is the phone title bar (back button, parent
// line, the wrapping h1). From 64rem it is the h1 with, above it, the "Show lessons" button
// and the course name as a small muted line where the tree is not in place.
export function BuilderHeader({
  title,
  titleRef,
  back,
  course,
  treeButton,
}: {
  title: string
  titleRef?: Ref<HTMLHeadingElement>
  // The phone title bar's back button and parent line; pass it only below 64rem.
  back?: Back
  course?: string
  treeButton?: ReactNode
}) {
  return (
    <div className={styles.header}>
      {treeButton ? <div className={styles.tree}>{treeButton}</div> : null}
      {course ? <p className={styles.course}>{course}</p> : null}
      <TitleBar title={title} back={back} titleRef={titleRef} />
    </div>
  )
}

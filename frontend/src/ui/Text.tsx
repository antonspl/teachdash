import type { ReactNode } from 'react'
import styles from './Text.module.css'

// `wrap` lets a long word without spaces, such as an email, break across lines.
// `strong` is a line that carries the page's content: body colour, weight 600.
// `reserveControl` keeps the line as tall as a button, for a state that a button replaces.
// `live` puts the line in a polite status region that is always rendered, so it exists before
// its text changes; the paragraph is there only while there is text, so no text adds no space.
export function Text({
  children,
  wrap,
  strong,
  reserveControl,
  live,
}: {
  children?: ReactNode
  wrap?: boolean
  strong?: boolean
  reserveControl?: boolean
  live?: boolean
}) {
  const classes = [styles.text]
  if (wrap) classes.push(styles.wrap)
  if (strong) classes.push(styles.strong)
  if (reserveControl) classes.push(styles.reserveControl)
  const paragraph = <p className={classes.join(' ')}>{children}</p>
  if (!live) {
    return paragraph
  }
  const empty = children === undefined || children === null || children === ''
  return (
    // A plain block with no margin or padding: the paragraph's margin collapses through it.
    <div role="status">{empty ? null : paragraph}</div>
  )
}

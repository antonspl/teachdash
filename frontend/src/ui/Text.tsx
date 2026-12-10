import type { ReactNode } from 'react'
import styles from './Text.module.css'

// `wrap` lets a long word without spaces, such as an email, break across lines.
// `strong` is a line that carries the page's content: body colour, weight 600.
// `reserveControl` keeps the line as tall as a button, for a state that a button replaces.
export function Text({
  children,
  wrap,
  strong,
  reserveControl,
}: {
  children: ReactNode
  wrap?: boolean
  strong?: boolean
  reserveControl?: boolean
}) {
  const classes = [styles.text]
  if (wrap) classes.push(styles.wrap)
  if (strong) classes.push(styles.strong)
  if (reserveControl) classes.push(styles.reserveControl)
  return <p className={classes.join(' ')}>{children}</p>
}

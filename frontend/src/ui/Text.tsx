import type { ReactNode } from 'react'
import styles from './Text.module.css'

// `wrap` lets a long word without spaces, such as an email, break across lines.
// `strong` is a line that carries the page's content: body colour, weight 600.
export function Text({
  children,
  wrap,
  strong,
}: {
  children: ReactNode
  wrap?: boolean
  strong?: boolean
}) {
  const classes = [styles.text]
  if (wrap) classes.push(styles.wrap)
  if (strong) classes.push(styles.strong)
  return <p className={classes.join(' ')}>{children}</p>
}

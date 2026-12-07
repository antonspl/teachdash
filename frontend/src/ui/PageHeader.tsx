import type { ReactNode } from 'react'
import styles from './PageHeader.module.css'
import { Title } from './Title'
import { TitleBar } from './TitleBar'

// The page's title bar: the h1, a muted count beside it and the page action, in one
// wrapping row (the count and the action share a wrapper: full width under the h1 below 64rem, the rest of the row from 64rem). The count
// and the title text come from the consumer (no copy here). The h1 is the focus target of `AppFrame` after a view change, hence `tabIndex={-1}`.
export function PageHeader({
  title,
  count,
  action,
  phoneTitleBar,
}: {
  title: string
  count?: string
  action?: ReactNode
  phoneTitleBar?: boolean
}) {
  const className = phoneTitleBar
    ? `${styles.header} ${styles.withPhoneTitleBar}`
    : styles.header

  return (
    <div className={className}>
      {phoneTitleBar ? (
        <TitleBar title={title} />
      ) : (
        <Title tabIndex={-1} noMargin>
          {title}
        </Title>
      )}
      {count || action ? (
        <div className={styles.rest}>
          {count ? <span className={styles.count}>{count}</span> : null}
          {action ? <div className={styles.action}>{action}</div> : null}
        </div>
      ) : null}
    </div>
  )
}

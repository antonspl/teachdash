import type { ReactNode } from 'react'
import styles from './Toolbar.module.css'

// The row between a list page's header and its list: the search field on the left and, from
// the pager's slice on, the top pager on the right. It uses the header's gutters, so the
// field lines up with the title and the list edges.
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className={styles.toolbar}>{children}</div>
}

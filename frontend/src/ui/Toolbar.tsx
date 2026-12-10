import type { ReactNode } from 'react'
import styles from './Toolbar.module.css'

// The row between a list page's header and its list: the search field on the left and the top
// pager on the right. It uses the header's gutters, so the field lines up with the title and
// the list edges. `end` is the row below the list (the bottom pager), aligned to the end.
export function Toolbar({
  children,
  end,
}: {
  children: ReactNode
  end?: boolean
}) {
  return (
    <div className={end ? `${styles.toolbar} ${styles.end}` : styles.toolbar}>
      {children}
    </div>
  )
}

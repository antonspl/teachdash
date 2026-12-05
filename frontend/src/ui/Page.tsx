import type { ReactNode } from 'react'
import styles from './Page.module.css'

export function Page({
  children,
  layout = 'reading',
}: {
  children: ReactNode
  layout?: 'reading' | 'full'
}) {
  return (
    <main className={layout === 'full' ? styles.full : styles.page}>
      {children}
    </main>
  )
}

export function PageContent({ children }: { children: ReactNode }) {
  return <div className={styles.content}>{children}</div>
}

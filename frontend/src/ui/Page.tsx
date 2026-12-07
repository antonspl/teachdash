import type { ReactNode, Ref } from 'react'
import styles from './Page.module.css'

export function Page({
  children,
  layout = 'reading',
}: {
  children: ReactNode
  layout?: 'reading' | 'full' | 'form'
}) {
  return (
    <main className={styles[layout === 'reading' ? 'page' : layout]}>
      {children}
    </main>
  )
}

export function PageContent({ children }: { children: ReactNode }) {
  return <div className={styles.content}>{children}</div>
}

export function PageIntro({
  children,
  ref,
}: {
  children: ReactNode
  ref: Ref<HTMLDivElement>
}) {
  return (
    <div ref={ref} className={styles.intro}>
      {children}
    </div>
  )
}

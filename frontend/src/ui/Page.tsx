import type { ReactNode, Ref } from 'react'
import styles from './Page.module.css'

export const MAIN_ID = 'main-content'

export function Page({
  children,
  layout = 'reading',
}: {
  children: ReactNode
  layout?: 'reading' | 'full' | 'form' | 'home'
}) {
  return (
    <main
      id={MAIN_ID}
      tabIndex={-1}
      className={styles[layout === 'reading' ? 'page' : layout]}
    >
      {children}
    </main>
  )
}

export function PageContent({
  children,
  ref,
}: {
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}) {
  return (
    <div ref={ref} className={styles.content}>
      {children}
    </div>
  )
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

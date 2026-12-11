import type { ReactNode, Ref } from 'react'
import styles from './Page.module.css'

export const MAIN_ID = 'main-content'

// The builder layout holds two panes: `aside` (the lesson tree) sits beside `main`, outside it,
// so the skip link and the main landmark are the outline only. Below 64rem there is no tree.
export function Page({
  children,
  layout = 'reading',
  aside,
}: {
  children: ReactNode
  layout?: 'reading' | 'full' | 'form' | 'home' | 'builder'
  aside?: ReactNode
}) {
  if (layout === 'builder') {
    return (
      <div className={styles.builderFrame}>
        {aside}
        <main id={MAIN_ID} tabIndex={-1} className={styles.builder}>
          {children}
        </main>
      </div>
    )
  }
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

// The builder outline's body: the page's blocks under the header, with the page gutters.
export function BuilderBody({
  children,
  ref,
}: {
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}) {
  return (
    <div ref={ref} className={styles.builderBody}>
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
